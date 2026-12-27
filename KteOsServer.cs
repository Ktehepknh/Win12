// KteOs 12 local server + web proxy for KteBrowser.
// Build (Windows, .NET Framework 4.x):
//   csc.exe /nologo /optimize+ /target:exe /out:KteOsServer.exe /r:System.Net.Http.dll KteOsServer.cs
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;

internal static class KteOsServer
{
    private const string Version = "6.0";
    private const int MaxHtmlBytes = 12 * 1024 * 1024;
    private const int MaxCssBytes = 8 * 1024 * 1024;
    private static readonly Encoding Utf8 = new UTF8Encoding(false);

    private static string _root;
    private static int _appPort = 8765;
    private static int _proxyPort = 8766;
    private static string _proxyOrigin;
    private static HttpListener _appListener;
    private static HttpListener _proxyListener;
    private static HttpClient _client;
    private static DateTime _lastActivity = DateTime.UtcNow;
    private static volatile bool _stopping;
    private static long _requestCount;
    private static string _iconFile;

    private static readonly Regex TagAttrRegex = new Regex(
        "([a-zA-Z_:][-a-zA-Z0-9_:.]*)(?:\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s\"'=<>`]+)))?",
        RegexOptions.Compiled);

    private static readonly Regex CssUrlRegex = new Regex(
        "url\\(\\s*(?:\"([^\"]*)\"|'([^']*)'|([^)]*?))\\s*\\)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex CssImportRegex = new Regex(
        "(@import\\s+)([\"'])([^\"']+)\\2",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex BaseHrefRegex = new Regex(
        "<base\\b[^>]*?\\bhref\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)'|([^\\s>]+))",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex MetaRefreshRegex = new Regex(
        "^\\s*(\\d+)\\s*;\\s*url\\s*=\\s*(.+)\\s*$",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static readonly Regex CharsetRegex = new Regex(
        "charset\\s*=\\s*[\"']?\\s*([a-zA-Z0-9_\\-]+)",
        RegexOptions.IgnoreCase | RegexOptions.Compiled);

    private static int Main(string[] args)
    {
        for (int i = 0; i < args.Length; i++)
        {
            string a = args[i];
            if (a == "--root" && i + 1 < args.Length) _root = args[++i];
            else if (a == "--port" && i + 1 < args.Length) int.TryParse(args[++i], out _appPort);
            else if (a == "--proxy-port" && i + 1 < args.Length) int.TryParse(args[++i], out _proxyPort);
        }

        if (string.IsNullOrEmpty(_root)) _root = AppDomain.CurrentDomain.BaseDirectory;
        try
        {
            _root = Path.GetFullPath(_root);
            // Keep the trailing slash for a drive root ("D:\") — otherwise Path.Combine treats it as drive-relative.
            if (_root.Length > 3) _root = _root.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        }
        catch { _root = AppDomain.CurrentDomain.BaseDirectory; }

        _proxyOrigin = "http://127.0.0.1:" + _proxyPort;
        _iconFile = Path.Combine(_root, "kteos.ico");
        Log("KteOs Server " + Version + " | root=" + _root + " | app=" + _appPort + " | proxy=" + _proxyPort);

        try
        {
            // TLS 1.2 is not a named enum member in every .NET 4.x reference assembly.
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)768 | SecurityProtocolType.Tls;
            ServicePointManager.DefaultConnectionLimit = 100;
            ServicePointManager.Expect100Continue = false;
            ServicePointManager.ServerCertificateValidationCallback = delegate { return true; };

            HttpClientHandler handler = new HttpClientHandler();
            handler.AllowAutoRedirect = true;
            handler.MaxAutomaticRedirections = 10;
            handler.UseCookies = true;
            handler.CookieContainer = new CookieContainer();
            handler.AutomaticDecompression = DecompressionMethods.GZip | DecompressionMethods.Deflate;

            _client = new HttpClient(handler);
            _client.Timeout = TimeSpan.FromSeconds(30);
            _client.DefaultRequestHeaders.TryAddWithoutValidation("User-Agent",
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36");
            _client.DefaultRequestHeaders.TryAddWithoutValidation("Accept-Language", "ru-RU,ru;q=0.9,en-US;q=0.8,en;q=0.7");
        }
        catch (Exception ex)
        {
            Log("Init error: " + ex);
            return 1;
        }

        try
        {
            _appListener = new HttpListener();
            _appListener.Prefixes.Add("http://127.0.0.1:" + _appPort + "/");
            _appListener.Start();

            _proxyListener = new HttpListener();
            _proxyListener.Prefixes.Add("http://127.0.0.1:" + _proxyPort + "/");
            _proxyListener.Start();
        }
        catch (Exception ex)
        {
            Log("Listen error: " + ex.Message);
            return 2;
        }

        Thread appThread = new Thread(delegate() { AcceptLoop(_appListener, false); });
        appThread.IsBackground = true;
        appThread.Start();
        Thread proxyThread = new Thread(delegate() { AcceptLoop(_proxyListener, true); });
        proxyThread.IsBackground = true;
        proxyThread.Start();
        Thread idleThread = new Thread(IdleLoop);
        idleThread.IsBackground = true;
        idleThread.Start();

        Log("READY");
        while (!_stopping) Thread.Sleep(150);

        try { _appListener.Stop(); } catch { }
        try { _proxyListener.Stop(); } catch { }
        return 0;
    }

    private static void Log(string text)
    {
        try
        {
            string dir = Path.Combine(
                Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KteOs");
            Directory.CreateDirectory(dir);
            File.AppendAllText(Path.Combine(dir, "server.log"),
                DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " + text + Environment.NewLine, Utf8);
        }
        catch { }
    }

    private static void IdleLoop()
    {
        // The page sends a heartbeat every few seconds. When the application window is closed,
        // the backend shuts itself down after two minutes of inactivity.
        while (!_stopping)
        {
            Thread.Sleep(5000);
            if ((DateTime.UtcNow - _lastActivity).TotalSeconds > 120)
            {
                Log("Idle shutdown");
                _stopping = true;
            }
        }
    }

    private static void AcceptLoop(HttpListener listener, bool isProxy)
    {
        while (!_stopping && listener.IsListening)
        {
            HttpListenerContext ctx;
            try { ctx = listener.GetContext(); }
            catch
            {
                if (_stopping) break;
                Thread.Sleep(40);
                continue;
            }

            ThreadPool.QueueUserWorkItem(delegate(object state)
            {
                HttpListenerContext c = (HttpListenerContext)state;
                try
                {
                    Interlocked.Increment(ref _requestCount);
                    _lastActivity = DateTime.UtcNow;
                    if (isProxy) HandleProxy(c);
                    else HandleApp(c);
                }
                catch (Exception ex)
                {
                    Log("Request error: " + ex);
                    try { SendText(c, 500, "text/plain; charset=utf-8", "Internal server error: " + ex.Message); } catch { }
                }
            }, ctx);
        }
    }

    // ---------------------------------------------------------------------
    // Application server (static files + small local API)
    // ---------------------------------------------------------------------
    private static void HandleApp(HttpListenerContext ctx)
    {
        string rawPath = ctx.Request.Url.AbsolutePath;
        string path;
        try { path = Uri.UnescapeDataString(rawPath); }
        catch { path = rawPath; }

        if (path == "/api/status")
        {
            string json = "{\"ok\":true,\"version\":" + JsonString(Version) +
                          ",\"appPort\":" + _appPort +
                          ",\"proxyPort\":" + _proxyPort +
                          ",\"proxyOrigin\":" + JsonString(_proxyOrigin) +
                          ",\"proxy\":true,\"requests\":" + Interlocked.Read(ref _requestCount) +
                          ",\"online\":" + (IsNetworkAvailable() ? "true" : "false") + "}";
            SendText(ctx, 200, "application/json; charset=utf-8", json);
            return;
        }

        if (path == "/api/heartbeat")
        {
            SendText(ctx, 200, "application/json; charset=utf-8", "{\"ok\":true}");
            return;
        }

        if (path == "/api/open")
        {
            if (!IsTrustedLocalPost(ctx.Request)) { SendText(ctx, 403, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"forbidden\"}"); return; }
            string body = ReadRequestBody(ctx.Request);
            string url = ExtractJsonString(body, "url");
            if (!IsHttpUrl(url)) { SendText(ctx, 400, "application/json; charset=utf-8", "{\"ok\":false,\"error\":\"bad url\"}"); return; }
            try
            {
                Process.Start(new ProcessStartInfo(url) { UseShellExecute = true });
                SendText(ctx, 200, "application/json; charset=utf-8", "{\"ok\":true}");
            }
            catch (Exception ex)
            {
                SendText(ctx, 500, "application/json; charset=utf-8", "{\"ok\":false,\"error\":" + JsonString(ex.Message) + "}");
            }
            return;
        }

        if (path == "/api/shutdown")
        {
            if (!IsTrustedLocalPost(ctx.Request)) { SendText(ctx, 403, "application/json; charset=utf-8", "{\"ok\":false}"); return; }
            SendText(ctx, 200, "application/json; charset=utf-8", "{\"ok\":true}");
            ThreadPool.QueueUserWorkItem(delegate(object s) { Thread.Sleep(300); _stopping = true; });
            return;
        }

        if (path == "/api/weather")
        {
            HandleWeather(ctx);
            return;
        }

        if (path == "/api/text")
        {
            HandleTextFetch(ctx);
            return;
        }

        // Static files: index.html and all bundled apps/games.
        if (path == "/") path = "/index.html";
        if (path == "/favicon.ico" && !File.Exists(Path.Combine(_root, "favicon.ico"))) path = "/kteos.ico";

        string relative = path.TrimStart('/').Replace('/', Path.DirectorySeparatorChar);
        string full;
        try { full = Path.GetFullPath(Path.Combine(_root, relative)); }
        catch { SendText(ctx, 400, "text/plain; charset=utf-8", "Bad path"); return; }

        string rootPrefix = _root.EndsWith(Path.DirectorySeparatorChar.ToString()) ? _root : _root + Path.DirectorySeparatorChar;
        if (!full.StartsWith(rootPrefix, StringComparison.OrdinalIgnoreCase))
        {
            SendText(ctx, 403, "text/plain; charset=utf-8", "Forbidden");
            return;
        }
        if (Directory.Exists(full)) full = Path.Combine(full, "index.html");
        if (!File.Exists(full))
        {
            SendText(ctx, 404, "text/html; charset=utf-8",
                "<!doctype html><meta charset=utf-8><title>404</title><body style=\"background:#0b1020;color:#eee;font:16px Segoe UI,sans-serif;padding:40px\"><h1>404</h1><p>Файл не найден: " + HtmlEscape(path) + "</p></body>");
            return;
        }

        ServeFile(ctx, full);
    }

    private static bool IsTrustedLocalPost(HttpListenerRequest req)
    {
        if (req.HttpMethod != "POST") return false;
        if (req.Headers["X-KteOs"] != "1") return false;
        string origin = req.Headers["Origin"];
        if (!string.IsNullOrEmpty(origin) &&
            origin != "http://127.0.0.1:" + _appPort && origin != "http://localhost:" + _appPort) return false;
        return true;
    }

    private static void HandleWeather(HttpListenerContext ctx)
    {
        string city = QueryParam(ctx.Request.Url.Query, "city");
        if (string.IsNullOrWhiteSpace(city)) city = "Москва";
        city = city.Trim();
        if (city.Length > 80) city = city.Substring(0, 80);

        try
        {
            string encoded = Uri.EscapeDataString(city);
            string url = "https://wttr.in/" + encoded + "?format=%25t%7C%25C%7C%25c%7C%25f%7C%25h&lang=ru&m";
            using (HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Get, new Uri(url)))
            {
                req.Headers.TryAddWithoutValidation("Accept", "text/plain");
                using (HttpResponseMessage resp = _client.SendAsync(req).GetAwaiter().GetResult())
                {
                    string text = resp.Content.ReadAsStringAsync().GetAwaiter().GetResult().Trim();
                    if (text.StartsWith("<"))
                    {
                        // wttr.in sometimes wraps its plain format into a small HTML page.
                        Match container = Regex.Match(text, "(?is)<div[^>]*class=[\"']term-container[\"'][^>]*>(.*?)</div>");
                        if (container.Success) text = WebUtility.HtmlDecode(container.Groups[1].Value).Trim();
                        else text = WebUtility.HtmlDecode(Regex.Replace(text, "(?s)<[^>]+>", " ")).Trim();
                    }
                    if (!resp.IsSuccessStatusCode || string.IsNullOrEmpty(text) || text.IndexOf('|') < 0)
                    {
                        SendText(ctx, 200, "application/json; charset=utf-8",
                            "{\"ok\":false,\"error\":\"Сервис погоды временно недоступен\"}");
                        return;
                    }
                    string[] p = text.Split('|');
                    string json = "{\"ok\":true,\"city\":" + JsonString(city) +
                                  ",\"temp\":" + JsonString(p.Length > 0 ? p[0].Trim() : "") +
                                  ",\"desc\":" + JsonString(p.Length > 1 ? p[1].Trim() : "") +
                                  ",\"icon\":" + JsonString(p.Length > 2 ? p[2].Trim() : "🌡") +
                                  ",\"feels\":" + JsonString(p.Length > 3 ? p[3].Trim() : "") +
                                  ",\"humidity\":" + JsonString(p.Length > 4 ? p[4].Trim() : "") + "}";
                    SendText(ctx, 200, "application/json; charset=utf-8", json);
                }
            }
        }
        catch (Exception ex)
        {
            SendText(ctx, 200, "application/json; charset=utf-8",
                "{\"ok\":false,\"error\":" + JsonString(FriendlyError(ex, null)) + "}");
        }
    }

    private static void HandleTextFetch(HttpListenerContext ctx)
    {
        string target = QueryParam(ctx.Request.Url.Query, "url");
        if (!IsHttpUrl(target)) { SendText(ctx, 400, "text/plain; charset=utf-8", "Укажите http(s)-адрес"); return; }
        try
        {
            using (HttpRequestMessage req = new HttpRequestMessage(HttpMethod.Get, new Uri(target)))
            {
                req.Headers.TryAddWithoutValidation("Accept", "text/html,application/xhtml+xml,text/plain,*/*;q=0.8");
                using (HttpResponseMessage resp = _client.SendAsync(req).GetAwaiter().GetResult())
                {
                    byte[] raw = ReadAllBytesLimited(resp.Content, 2 * 1024 * 1024);
                    string text = DecodeBytes(raw, resp.Content.Headers.ContentType);
                    if (text.IndexOf("<html", StringComparison.OrdinalIgnoreCase) >= 0 || text.IndexOf("<body", StringComparison.OrdinalIgnoreCase) >= 0 || text.IndexOf("<div", StringComparison.OrdinalIgnoreCase) >= 0)
                    {
                        text = Regex.Replace(text, "(?is)<(script|style|noscript|svg)[^>]*>.*?</\\1>", " ");
                        text = Regex.Replace(text, "(?s)<[^>]+>", " ");
                        text = WebUtility.HtmlDecode(text);
                        text = Regex.Replace(text, "[\\t ]+", " ");
                        text = Regex.Replace(text, "\\n\\s*\\n+", "\n");
                        text = text.Trim();
                    }
                    if (text.Length > 6000) text = text.Substring(0, 6000) + "\n...";
                    SendText(ctx, 200, "text/plain; charset=utf-8", text);
                }
            }
        }
        catch (Exception ex)
        {
            SendText(ctx, 502, "text/plain; charset=utf-8", FriendlyError(ex, null));
        }
    }

    private static void ServeFile(HttpListenerContext ctx, string full)
    {
        string ext = Path.GetExtension(full).ToLowerInvariant();
        string mime = MimeFor(ext);
        bool isText = mime.StartsWith("text/") || mime.Contains("javascript") || mime.Contains("json") || mime.Contains("xml") || mime.Contains("svg");
        if (isText) mime += "; charset=utf-8";

        long start = 0, end;
        long length;
        try { length = new FileInfo(full).Length; }
        catch { SendText(ctx, 404, "text/plain; charset=utf-8", "Not found"); return; }
        end = length > 0 ? length - 1 : 0;
        bool partial = false;

        string range = ctx.Request.Headers["Range"];
        if (!string.IsNullOrEmpty(range) && range.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase) && length > 0)
        {
            string spec = range.Substring(6).Split(',')[0].Trim();
            int dash = spec.IndexOf('-');
            if (dash >= 0)
            {
                string a = spec.Substring(0, dash).Trim();
                string b = spec.Substring(dash + 1).Trim();
                if (a.Length == 0)
                {
                    long suffix;
                    if (long.TryParse(b, out suffix)) { start = Math.Max(0, length - suffix); end = length - 1; partial = true; }
                }
                else
                {
                    long s, e;
                    if (long.TryParse(a, out s) && s >= 0 && s < length)
                    {
                        start = s;
                        if (b.Length > 0 && long.TryParse(b, out e)) end = Math.Min(e, length - 1); else end = length - 1;
                        if (end >= start) partial = true;
                    }
                }
            }
        }

        try
        {
            ctx.Response.ContentType = mime;
            ctx.Response.Headers["Accept-Ranges"] = "bytes";
            ctx.Response.Headers["Cache-Control"] = ext == ".html" || ext == ".js" || ext == ".css" || ext == ".json" ? "no-cache" : "public, max-age=3600";
            ctx.Response.StatusCode = partial ? 206 : 200;
            long count = length == 0 ? 0 : end - start + 1;
            if (partial) ctx.Response.Headers["Content-Range"] = "bytes " + start + "-" + end + "/" + length;
            ctx.Response.ContentLength64 = count;
            if (ctx.Request.HttpMethod != "HEAD" && count > 0)
            {
                using (FileStream fs = new FileStream(full, FileMode.Open, FileAccess.Read, FileShare.ReadWrite))
                {
                    fs.Seek(start, SeekOrigin.Begin);
                    byte[] buffer = new byte[64 * 1024];
                    long left = count;
                    while (left > 0)
                    {
                        int n = fs.Read(buffer, 0, (int)Math.Min(buffer.Length, left));
                        if (n <= 0) break;
                        ctx.Response.OutputStream.Write(buffer, 0, n);
                        left -= n;
                    }
                }
            }
            ctx.Response.OutputStream.Close();
        }
        catch { try { ctx.Response.Abort(); } catch { } }
    }

    // ---------------------------------------------------------------------
    // Proxy server (separate origin so proxied pages cannot touch KteOs)
    // ---------------------------------------------------------------------
    private static void HandleProxy(HttpListenerContext ctx)
    {
        string method = ctx.Request.HttpMethod;
        if (method == "OPTIONS")
        {
            ctx.Response.StatusCode = 204;
            ctx.Response.Headers["Access-Control-Allow-Origin"] = "*";
            ctx.Response.Headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS, HEAD";
            ctx.Response.Headers["Access-Control-Allow-Headers"] = "*";
            ctx.Response.OutputStream.Close();
            return;
        }

        string escapedPath = ctx.Request.Url.AbsolutePath;
        string query = ctx.Request.Url.Query;
        Uri target = null;

        if (escapedPath.StartsWith("/p/", StringComparison.Ordinal))
        {
            target = ParseProxyPath(escapedPath.Substring(3), query);
        }
        else if (escapedPath == "/api/proxy")
        {
            string u = QueryParam(query, "url");
            Uri parsed;
            if (IsHttpUrl(u) && Uri.TryCreate(u, UriKind.Absolute, out parsed)) target = parsed;
        }
        else
        {
            // Root-relative requests made by scripts inside a proxied page.
            string referer = ctx.Request.Headers["Referer"];
            Uri refUri;
            if (!string.IsNullOrEmpty(referer) && Uri.TryCreate(referer, UriKind.Absolute, out refUri) &&
                refUri.AbsolutePath.StartsWith("/p/", StringComparison.Ordinal))
            {
                Uri refTarget = ParseProxyPath(refUri.AbsolutePath.Substring(3), refUri.Query);
                if (refTarget != null)
                {
                    Uri built;
                    if (Uri.TryCreate(refTarget.GetLeftPart(UriPartial.Authority) + escapedPath + query, UriKind.Absolute, out built)) target = built;
                }
            }
        }

        if (target == null)
        {
            SendProxyError(ctx, 400, "Некорректный адрес", "");
            return;
        }

        ProxyFetch(ctx, target, method);
    }

    private static Uri ParseProxyPath(string rest, string query)
    {
        int sep = rest.IndexOf('/');
        if (sep <= 0) return null;
        string scheme = rest.Substring(0, sep).ToLowerInvariant();
        string remainder = rest.Substring(sep + 1);
        if ((scheme != "http" && scheme != "https") || remainder.Length == 0) return null;
        Uri uri;
        if (Uri.TryCreate(scheme + "://" + remainder + query, UriKind.Absolute, out uri)) return uri;
        return null;
    }

    private static void ProxyFetch(HttpListenerContext ctx, Uri target, string method)
    {
        if (target.Scheme != "http" && target.Scheme != "https")
        {
            SendProxyError(ctx, 400, "Поддерживаются только http:// и https://", target.AbsoluteUri);
            return;
        }

        byte[] body = null;
        if (method == "POST" || method == "PUT" || method == "PATCH" || method == "DELETE")
        {
            using (MemoryStream ms = new MemoryStream())
            {
                ctx.Request.InputStream.CopyTo(ms);
                body = ms.ToArray();
            }
        }

        HttpRequestMessage req = new HttpRequestMessage(new HttpMethod(method), target);
        if (body != null)
        {
            ByteArrayContent content = new ByteArrayContent(body);
            string ct = ctx.Request.ContentType;
            if (!string.IsNullOrEmpty(ct)) content.Headers.TryAddWithoutValidation("Content-Type", ct);
            req.Content = content;
        }

        string accept = ctx.Request.Headers["Accept"];
        req.Headers.TryAddWithoutValidation("Accept",
            string.IsNullOrEmpty(accept) ? "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8" : accept);
        string xrw = ctx.Request.Headers["X-Requested-With"];
        if (!string.IsNullOrEmpty(xrw)) req.Headers.TryAddWithoutValidation("X-Requested-With", xrw);
        string range = ctx.Request.Headers["Range"];
        if (!string.IsNullOrEmpty(range)) req.Headers.TryAddWithoutValidation("Range", range);
        string lang = ctx.Request.Headers["Accept-Language"];
        if (!string.IsNullOrEmpty(lang)) req.Headers.TryAddWithoutValidation("Accept-Language", lang);
        req.Headers.TryAddWithoutValidation("Referer", target.GetLeftPart(UriPartial.Authority) + "/");

        HttpResponseMessage resp;
        try
        {
            resp = _client.SendAsync(req, HttpCompletionOption.ResponseHeadersRead).GetAwaiter().GetResult();
        }
        catch (Exception ex)
        {
            SendProxyError(ctx, 502, FriendlyError(ex, target), target.AbsoluteUri);
            return;
        }

        using (resp)
        {
            Uri finalUri = resp.RequestMessage != null && resp.RequestMessage.RequestUri != null
                ? resp.RequestMessage.RequestUri : target;
            string contentTypeHeader = resp.Content.Headers.ContentType != null ? resp.Content.Headers.ContentType.ToString() : "";
            string mediaType = resp.Content.Headers.ContentType != null ? resp.Content.Headers.ContentType.MediaType : "";
            if (string.IsNullOrEmpty(mediaType)) mediaType = MimeFor(Path.GetExtension(finalUri.AbsolutePath)).Split(';')[0].Trim();
            mediaType = mediaType.ToLowerInvariant();

            bool isHtml = mediaType == "text/html" || mediaType == "application/xhtml+xml";
            bool isCss = mediaType == "text/css";
            bool isHead = method == "HEAD";

            ctx.Response.StatusCode = (int)resp.StatusCode;
            ctx.Response.Headers["X-KteOs-Proxy"] = "1";
            ctx.Response.Headers["Access-Control-Allow-Origin"] = "*";
            ctx.Response.Headers["Cache-Control"] = "no-store";

            if (resp.Content.Headers.ContentDisposition != null)
                ctx.Response.Headers["Content-Disposition"] = resp.Content.Headers.ContentDisposition.ToString();
            if (resp.StatusCode == HttpStatusCode.PartialContent)
            {
                if (resp.Content.Headers.ContentRange != null) ctx.Response.Headers["Content-Range"] = resp.Content.Headers.ContentRange.ToString();
                ctx.Response.Headers["Accept-Ranges"] = "bytes";
            }

            if (isHead || resp.StatusCode == HttpStatusCode.NoContent || resp.StatusCode == HttpStatusCode.NotModified)
            {
                ctx.Response.ContentLength64 = 0;
                ctx.Response.OutputStream.Close();
                return;
            }

            if (isHtml && !isHead)
            {
                byte[] raw = ReadAllBytesLimited(resp.Content, MaxHtmlBytes);
                string html = DecodeBytes(raw, resp.Content.Headers.ContentType);
                string rewritten = RewriteHtml(html, finalUri);
                byte[] outBytes = Utf8.GetBytes(rewritten);
                ctx.Response.ContentType = "text/html; charset=utf-8";
                ctx.Response.ContentLength64 = outBytes.Length;
                ctx.Response.OutputStream.Write(outBytes, 0, outBytes.Length);
                ctx.Response.OutputStream.Close();
                return;
            }

            if (isCss && !isHead)
            {
                byte[] raw = ReadAllBytesLimited(resp.Content, MaxCssBytes);
                string css = DecodeBytes(raw, resp.Content.Headers.ContentType);
                string rewritten = RewriteCss(css, finalUri);
                byte[] outBytes = Utf8.GetBytes(rewritten);
                ctx.Response.ContentType = "text/css; charset=utf-8";
                ctx.Response.ContentLength64 = outBytes.Length;
                ctx.Response.OutputStream.Write(outBytes, 0, outBytes.Length);
                ctx.Response.OutputStream.Close();
                return;
            }

            ctx.Response.ContentType = string.IsNullOrEmpty(contentTypeHeader) ? MimeFor(Path.GetExtension(finalUri.AbsolutePath)) : contentTypeHeader;
            long? declared = resp.Content.Headers.ContentLength;
            bool encoded = resp.Content.Headers.ContentEncoding != null && resp.Content.Headers.ContentEncoding.Count > 0;
            if (declared.HasValue && !encoded) ctx.Response.ContentLength64 = declared.Value;
            else ctx.Response.SendChunked = true;

            using (Stream rs = resp.Content.ReadAsStreamAsync().GetAwaiter().GetResult())
            {
                byte[] buffer = new byte[64 * 1024];
                int n;
                while ((n = rs.Read(buffer, 0, buffer.Length)) > 0)
                {
                    ctx.Response.OutputStream.Write(buffer, 0, n);
                }
            }
            ctx.Response.OutputStream.Close();
        }
    }

    private static void SendProxyError(HttpListenerContext ctx, int status, string message, string url)
    {
        string html = BuildProxyErrorPage(url, message);
        try
        {
            byte[] bytes = Utf8.GetBytes(html);
            ctx.Response.StatusCode = status;
            ctx.Response.ContentType = "text/html; charset=utf-8";
            ctx.Response.Headers["Cache-Control"] = "no-store";
            ctx.Response.Headers["Access-Control-Allow-Origin"] = "*";
            ctx.Response.ContentLength64 = bytes.Length;
            ctx.Response.OutputStream.Write(bytes, 0, bytes.Length);
            ctx.Response.OutputStream.Close();
        }
        catch { try { ctx.Response.Abort(); } catch { } }
    }

    private static string BuildProxyErrorPage(string url, string message)
    {
        string safeUrl = HtmlEscape(url ?? "");
        string safeMsg = HtmlEscape(message ?? "Неизвестная ошибка");
        string urlJs = JsonString(url ?? "");
        string msgJs = JsonString(message ?? "");
        return "<!doctype html><html lang=\"ru\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width,initial-scale=1\">" +
               "<title>Сайт недоступен — KteBrowser</title><style>" +
               "*{box-sizing:border-box}body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(1200px 600px at 20% 0%,#26326b 0%,#0b1020 55%,#070a14 100%);color:#eef2ff;font:14px/1.55 'Segoe UI',system-ui,sans-serif}" +
               ".card{width:min(620px,92vw);padding:34px 36px;border-radius:22px;background:rgba(17,24,48,.82);border:1px solid rgba(255,255,255,.1);box-shadow:0 30px 80px rgba(0,0,0,.45);backdrop-filter:blur(20px)}" +
               ".ico{font-size:44px;margin-bottom:10px}h1{font-size:25px;margin:0 0 8px;font-weight:650}.url{display:inline-block;max-width:100%;overflow-wrap:anywhere;color:#9db4ff;background:rgba(255,255,255,.05);padding:6px 10px;border-radius:8px;font:12px Consolas,monospace}" +
               ".msg{margin:18px 0 22px;color:#c9d3f5}.row{display:flex;flex-wrap:wrap;gap:10px}button{cursor:pointer;border:0;border-radius:10px;padding:10px 16px;font:600 13px 'Segoe UI',sans-serif;color:#fff;background:#5b6cff}button.ghost{background:rgba(255,255,255,.09)}button:hover{filter:brightness(1.12)}" +
               ".hint{margin:20px 0 0;padding-top:14px;border-top:1px solid rgba(255,255,255,.08);color:#8f9bbd;font-size:12px}" +
               "</style></head><body><div class=\"card\"><div class=\"ico\">🛰️</div><h1>Не удалось открыть сайт</h1><div class=\"url\">" + safeUrl + "</div>" +
               "<div class=\"msg\">" + safeMsg + "</div><div class=\"row\"><button onclick=\"parent.postMessage({source:'kteos-web',type:'home'},'*')\">Новая вкладка</button>" +
               "<button class=\"ghost\" onclick=\"location.reload()\">Повторить</button><button class=\"ghost\" onclick=\"parent.postMessage({source:'kteos-web',type:'external',url:" + urlJs + "},'*')\">Открыть в браузере</button></div>" +
               "<p class=\"hint\">Прокси загружает сайты через локальный сервер KteOs. Часть сайтов с защитой от ботов, сложными SPA-приложениями или видеотрансляциями может работать не полностью — для них используйте кнопку «Открыть в браузере».</p></div>" +
               "<script>try{parent.postMessage({source:'kteos-web',type:'error',url:" + urlJs + ",message:" + msgJs + "},'*');}catch(e){}</script></body></html>";
    }

    // ---------------------------------------------------------------------
    // HTML / CSS rewriter
    // ---------------------------------------------------------------------
    private static string RewriteHtml(string html, Uri finalUri)
    {
        Uri baseUri = finalUri;
        Match baseMatch = BaseHrefRegex.Match(html);
        if (baseMatch.Success)
        {
            string rawBase = baseMatch.Groups[1].Success ? baseMatch.Groups[1].Value :
                             baseMatch.Groups[2].Success ? baseMatch.Groups[2].Value : baseMatch.Groups[3].Value;
            Uri parsed;
            if (Uri.TryCreate(finalUri, WebUtility.HtmlDecode(rawBase), out parsed) &&
                (parsed.Scheme == "http" || parsed.Scheme == "https")) baseUri = parsed;
        }

        StringBuilder sb = new StringBuilder(html.Length + 12000);
        int i = 0, len = html.Length;
        while (i < len)
        {
            int lt = html.IndexOf('<', i);
            if (lt < 0) { sb.Append(html, i, len - i); break; }
            if (lt > i) sb.Append(html, i, lt - i);

            if (lt + 1 >= len) { sb.Append('<'); break; }
            char c = html[lt + 1];

            if (c == '!')
            {
                if (lt + 3 < len && html[lt + 2] == '-' && html[lt + 3] == '-')
                {
                    int end = html.IndexOf("-->", lt + 4, StringComparison.Ordinal);
                    end = end < 0 ? len : end + 3;
                    sb.Append(html, lt, end - lt);
                    i = end;
                    continue;
                }
                int endDecl = html.IndexOf('>', lt + 2);
                if (endDecl < 0) endDecl = len - 1;
                sb.Append(html, lt, endDecl - lt + 1);
                i = endDecl + 1;
                continue;
            }

            if (c == '?' || c == '/')
            {
                int endClose = html.IndexOf('>', lt + 2);
                if (endClose < 0) endClose = len - 1;
                sb.Append(html, lt, endClose - lt + 1);
                i = endClose + 1;
                continue;
            }

            if (!char.IsLetter(c)) { sb.Append('<'); i = lt + 1; continue; }

            int j = lt + 1;
            char quote = '\0';
            while (j < len)
            {
                char ch = html[j];
                if (quote != '\0') { if (ch == quote) quote = '\0'; }
                else if (ch == '"' || ch == '\'') quote = ch;
                else if (ch == '>') break;
                j++;
            }
            if (j >= len) { sb.Append(html, lt, len - lt); break; }

            string tag = html.Substring(lt, j - lt + 1);
            int ne = 1;
            while (ne < tag.Length && (char.IsLetterOrDigit(tag[ne]) || tag[ne] == '-' || tag[ne] == ':' || tag[ne] == '_')) ne++;
            string name = tag.Substring(1, ne - 1).ToLowerInvariant();
            bool selfClosing = tag.Length > 2 && tag[tag.Length - 2] == '/';

            if (name == "base") { i = j + 1; continue; }

            sb.Append(RewriteOpenTag(tag, ne, name, baseUri));
            i = j + 1;

            if (!selfClosing && (name == "script" || name == "style" || name == "textarea" || name == "title" ||
                                 name == "xmp" || name == "noembed" || name == "noframes"))
            {
                int close = IndexOfIgnoreCase(html, "</" + name, i);
                if (close < 0) close = len;
                string inner = html.Substring(i, close - i);
                if (name == "style") inner = RewriteCss(inner, baseUri);
                sb.Append(inner);
                i = close;
            }
        }

        string result = sb.ToString();
        string injection = BuildHeadInjection(finalUri);
        Match head = Regex.Match(result, "<head\\b[^>]*>", RegexOptions.IgnoreCase);
        if (head.Success) return result.Insert(head.Index + head.Length, injection);
        Match htmlTag = Regex.Match(result, "<html\\b[^>]*>", RegexOptions.IgnoreCase);
        if (htmlTag.Success) return result.Insert(htmlTag.Index + htmlTag.Length, "<head>" + injection + "</head>");
        return "<!doctype html><html><head><meta charset=\"utf-8\">" + injection + "</head><body>" + result + "</body></html>";
    }

    private static string RewriteOpenTag(string tag, int nameEnd, string tagName, Uri baseUri)
    {
        if (tag.Length <= nameEnd + 1) return tag;
        string attrs = tag.Substring(nameEnd, tag.Length - nameEnd - 1);
        bool selfClosing = false;
        int trimmedEnd = attrs.Length;
        while (trimmedEnd > 0 && char.IsWhiteSpace(attrs[trimmedEnd - 1])) trimmedEnd--;
        if (trimmedEnd > 0 && attrs[trimmedEnd - 1] == '/')
        {
            selfClosing = true;
            attrs = attrs.Substring(0, trimmedEnd - 1);
        }

        string rewrittenAttrs = TagAttrRegex.Replace(attrs, delegate(Match m)
        {
            string attrName = m.Groups[1].Value;
            string lower = attrName.ToLowerInvariant();
            string raw = m.Groups[2].Success ? m.Groups[2].Value :
                         m.Groups[3].Success ? m.Groups[3].Value :
                         m.Groups[4].Success ? m.Groups[4].Value : null;

            if (lower == "integrity" || lower == "crossorigin" || lower == "nonce") return "";
            if (raw == null) return " " + attrName;

            string val = WebUtility.HtmlDecode(raw);
            bool rewrite = false;

            if (lower == "style") { val = RewriteCss(val, baseUri); rewrite = true; }
            else if (lower == "srcset" || lower == "imagesrcset") { val = RewriteSrcset(val, baseUri); rewrite = true; }
            else if (lower == "content" && tagName == "meta")
            {
                Match refresh = MetaRefreshRegex.Match(val);
                if (refresh.Success)
                {
                    val = refresh.Groups[1].Value + "; url=" + RewriteUrl(refresh.Groups[2].Value.Trim().Trim('"', '\''), baseUri);
                    rewrite = true;
                }
            }
            else if (IsUrlAttribute(tagName, lower))
            {
                string next = RewriteUrl(val, baseUri);
                if (next != val) { val = next; rewrite = true; }
            }

            if (!rewrite && raw.IndexOf('"') < 0 && raw.IndexOf('<') < 0 && raw.IndexOf('>') < 0) return " " + attrName + "=\"" + raw + "\"";
            return " " + attrName + "=\"" + EscapeAttr(val) + "\"";
        });

        return "<" + tag.Substring(1, nameEnd - 1) + rewrittenAttrs + (selfClosing ? " />" : ">");
    }

    private static bool IsUrlAttribute(string tag, string attr)
    {
        if (attr == "href")
        {
            return tag == "a" || tag == "area" || tag == "link" || tag == "use" || tag == "image";
        }
        if (attr == "xlink:href") return tag == "use" || tag == "image";
        if (attr == "src")
        {
            return tag == "img" || tag == "script" || tag == "iframe" || tag == "frame" || tag == "embed" ||
                   tag == "source" || tag == "video" || tag == "audio" || tag == "track" || tag == "input";
        }
        if (attr == "action" || attr == "formaction") return tag == "form" || tag == "button" || tag == "input";
        if (attr == "poster" || attr == "background") return true;
        if (attr == "cite") return tag == "blockquote" || tag == "q" || tag == "del" || tag == "ins";
        if (attr == "longdesc") return tag == "img" || tag == "frame" || tag == "iframe";
        if (attr == "data") return tag == "object";
        if (attr == "manifest") return tag == "html";
        if (attr == "data-src" || attr == "data-original" || attr == "data-lazy-src" || attr == "data-url" ||
            attr == "data-href" || attr == "data-bg" || attr == "data-background" || attr == "data-image") return true;
        return false;
    }

    private static string RewriteUrl(string raw, Uri baseUri)
    {
        if (raw == null) return raw;
        string t = raw.Trim();
        if (t.Length == 0 || t[0] == '#') return raw;
        string lower = t.ToLowerInvariant();
        if (lower.StartsWith("javascript:") || lower.StartsWith("data:") || lower.StartsWith("blob:") ||
            lower.StartsWith("mailto:") || lower.StartsWith("tel:") || lower.StartsWith("sms:") ||
            lower.StartsWith("about:") || lower.StartsWith("window.")) return raw;
        if (t.StartsWith(_proxyOrigin + "/p/", StringComparison.OrdinalIgnoreCase)) return raw;

        Uri abs;
        if (!Uri.TryCreate(baseUri, t, out abs)) return raw;
        if (abs.Scheme != "http" && abs.Scheme != "https") return raw;
        return ToProxyUrl(abs);
    }

    private static string ToProxyUrl(Uri abs)
    {
        string authority = abs.Host + (abs.IsDefaultPort ? "" : ":" + abs.Port.ToString(CultureInfo.InvariantCulture));
        return _proxyOrigin + "/p/" + abs.Scheme + "/" + authority + abs.PathAndQuery + abs.Fragment;
    }

    private static string RewriteSrcset(string value, Uri baseUri)
    {
        if (string.IsNullOrEmpty(value) || value.IndexOf("data:", StringComparison.OrdinalIgnoreCase) >= 0) return value;
        StringBuilder sb = new StringBuilder();
        string[] parts = value.Split(',');
        foreach (string part in parts)
        {
            string p = part.Trim();
            if (p.Length == 0) continue;
            int sp = p.IndexOfAny(new char[] { ' ', '\t', '\r', '\n' });
            string u = sp > 0 ? p.Substring(0, sp) : p;
            string d = sp > 0 ? p.Substring(sp) : "";
            if (sb.Length > 0) sb.Append(", ");
            sb.Append(RewriteUrl(u, baseUri)).Append(d);
        }
        return sb.ToString();
    }

    private static string RewriteCss(string css, Uri baseUri)
    {
        if (string.IsNullOrEmpty(css)) return css;
        css = CssUrlRegex.Replace(css, delegate(Match m)
        {
            string raw = m.Groups[1].Success ? m.Groups[1].Value :
                         m.Groups[2].Success ? m.Groups[2].Value : m.Groups[3].Value;
            string t = raw.Trim();
            if (t.Length == 0 || t[0] == '#' || t.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return m.Value;
            string next = RewriteUrl(t, baseUri);
            if (next == t) return m.Value;
            return "url(\"" + next.Replace("\"", "%22") + "\")";
        });
        css = CssImportRegex.Replace(css, delegate(Match m)
        {
            string raw = m.Groups[3].Value.Trim();
            if (raw.Length == 0 || raw.StartsWith("data:", StringComparison.OrdinalIgnoreCase)) return m.Value;
            string next = RewriteUrl(raw, baseUri);
            if (next == raw) return m.Value;
            string q = m.Groups[2].Value;
            return m.Groups[1].Value + q + next.Replace(q, "%22") + q;
        });
        return css;
    }

    private static string BuildHeadInjection(Uri finalUri)
    {
        string baseHref = ToProxyUrl(finalUri);
        string pageJs = JsonString(finalUri.AbsoluteUri);
        string bridge =
            "<base href=\"" + EscapeAttr(baseHref) + "\">" +
            "<script>(function(){" +
            "if(window.__kteosBridge)return;window.__kteosBridge=true;" +
            "var PAGE=" + pageJs + ",ORIGIN=location.origin,CURRENT=PAGE,lastTitle=document.title,_timer=null;" +
            "function stripProxy(u){try{var a=new URL(u,location.href);if(a.origin===ORIGIN&&a.pathname.indexOf('/p/')===0){var rest=a.pathname.slice(3),k=rest.indexOf('/'),sh=k<0?rest:rest.slice(0,k),p=k<0?'/':rest.slice(k),m=sh.match(/^(https?)\\/(.+)$/);if(m)return m[1]+'://'+m[2]+p+a.search+a.hash;}}catch(e){}return null;}" +
            "function realUrl(u){if(u==null)return CURRENT;var s=String(u),st=stripProxy(s);if(st)return st;try{return new URL(s,CURRENT).href;}catch(e){return s;}}" +
            "function proxyUrl(u){var s=String(u==null?'':u);if(!s||s.charAt(0)==='#')return s;var st=stripProxy(s);if(st){var sm=st.match(/^(https?):\\/\\/(.*)$/);if(sm)return ORIGIN+'/p/'+sm[1]+'/'+sm[2];return st;}" +
            "var a;try{a=new URL(s,CURRENT);}catch(e){return s;}" +
            "if(a.origin===ORIGIN){if(a.pathname.indexOf('/p/')===0||a.pathname.indexOf('/api/')===0)return a.href;}" +
            "if(a.protocol!=='http:'&&a.protocol!=='https:')return s;" +
            "return ORIGIN+'/p/'+a.protocol.slice(0,-1)+'/'+a.host+a.pathname+a.search+a.hash;}" +
            "function notify(type,extra){var d={source:'kteos-web',type:type,url:CURRENT};if(extra)for(var k in extra)d[k]=extra[k];try{parent.postMessage(d,'*');}catch(e){}}" +
            "function sendReady(){notify('ready',{title:document.title||CURRENT});}" +
            "function schedule(){if(_timer)clearTimeout(_timer);_timer=setTimeout(sendReady,90);}" +
            "document.addEventListener('click',function(e){if(e.button!==0&&e.button!==1)return;var a=e.target&&e.target.closest?e.target.closest('a[href]'):null;if(!a)return;var raw=a.getAttribute('href');if(raw==null)return;raw=raw.trim();if(!raw||raw.charAt(0)==='#')return;var lo=raw.toLowerCase();if(lo.indexOf('javascript:')===0)return;" +
            "if(lo.indexOf('mailto:')===0||lo.indexOf('tel:')===0){e.preventDefault();notify('external',{url:raw});return;}" +
            "if(lo.indexOf('blob:')===0||lo.indexOf('data:')===0)return;var full;try{full=new URL(raw,CURRENT).href;}catch(err){return;}if(!/^https?:/i.test(full))return;" +
            "var nt=a.target==='_blank'||e.ctrlKey||e.metaKey||e.shiftKey||e.button===1;if(a.hasAttribute('download')&&!nt)return;e.preventDefault();if(nt)notify('newtab',{url:full});else notify('navigate',{url:full});},true);" +
            "document.addEventListener('submit',function(e){var f=e.target;if(!f||!f.tagName||f.tagName!=='FORM')return;var raw=f.getAttribute('action');if(raw==null)return;raw=raw.trim();if(!raw||raw.charAt(0)==='#')return;var full;try{full=new URL(raw,CURRENT).href;}catch(err){return;}if(/^https?:/i.test(full))f.action=proxyUrl(full);},true);" +
            "try{var _f=window.fetch;if(_f)window.fetch=function(input,init){try{var u=null;if(typeof input==='string')u=input;else if(input&&typeof input.url==='string')u=input.url;else if(input&&typeof input.href==='string')u=input.href;if(u){var t=proxyUrl(u);if(t!==u){if(typeof Request!=='undefined'&&input instanceof Request)input=new Request(t,input);else input=t;}}}catch(e){}return _f.call(this,input,init);};}catch(e){}" +
            "try{var _xo=XMLHttpRequest.prototype.open;XMLHttpRequest.prototype.open=function(m,u){try{if(typeof u==='string')arguments[1]=proxyUrl(u);}catch(e){}return _xo.apply(this,arguments);};}catch(e){}" +
            "try{if(navigator.sendBeacon){var _sb=navigator.sendBeacon.bind(navigator);navigator.sendBeacon=function(u,d){try{u=proxyUrl(u);}catch(e){}return _sb(u,d);};}}catch(e){}" +
            "try{window.open=function(u){if(u){try{notify('newtab',{url:new URL(String(u),CURRENT).href});}catch(e){}}return null;};}catch(e){}" +
            "try{['pushState','replaceState'].forEach(function(n){var o=history[n];history[n]=function(s,t,u){if(u!=null){try{CURRENT=new URL(String(u),CURRENT).href;}catch(e){}}var r=o.apply(this,arguments);schedule();return r;};});}catch(e){}" +
            "try{Object.defineProperty(navigator,'serviceWorker',{get:function(){return undefined;}});}catch(e){}" +
            "window.addEventListener('hashchange',function(){try{CURRENT=realUrl(location.href);}catch(e){}schedule();});" +
            "if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',sendReady);else sendReady();" +
            "window.addEventListener('load',sendReady);" +
            "setInterval(function(){if((document.title||'')!==lastTitle){lastTitle=document.title||'';sendReady();}},1200);" +
            "})();</script>";
        return bridge;
    }

    // ---------------------------------------------------------------------
    // Helpers
    // ---------------------------------------------------------------------
    private static string DecodeBytes(byte[] raw, System.Net.Http.Headers.MediaTypeHeaderValue ct)
    {
        string charset = null;
        if (ct != null && !string.IsNullOrEmpty(ct.CharSet)) charset = ct.CharSet.Trim('"', '\'');
        if (string.IsNullOrEmpty(charset) && raw.Length > 0)
        {
            int n = Math.Min(raw.Length, 4096);
            string head = Encoding.ASCII.GetString(raw, 0, n);
            Match m = CharsetRegex.Match(head);
            if (m.Success) charset = m.Groups[1].Value;
        }
        Encoding enc = Utf8;
        if (!string.IsNullOrEmpty(charset))
        {
            try { enc = Encoding.GetEncoding(charset); }
            catch { enc = Utf8; }
        }
        string text = enc.GetString(raw);
        if (text.Length > 0 && text[0] == '\uFEFF') text = text.Substring(1);
        return text;
    }

    private static byte[] ReadAllBytesLimited(HttpContent content, int limit)
    {
        using (Stream stream = content.ReadAsStreamAsync().GetAwaiter().GetResult())
        using (MemoryStream ms = new MemoryStream())
        {
            byte[] buf = new byte[32 * 1024];
            int n;
            while ((n = stream.Read(buf, 0, buf.Length)) > 0)
            {
                ms.Write(buf, 0, n);
                if (ms.Length >= limit) break;
            }
            return ms.ToArray();
        }
    }

    private static string ReadRequestBody(HttpListenerRequest req)
    {
        try
        {
            using (StreamReader reader = new StreamReader(req.InputStream, Encoding.UTF8))
            {
                return reader.ReadToEnd();
            }
        }
        catch { return ""; }
    }

    private static string ExtractJsonString(string json, string key)
    {
        if (string.IsNullOrEmpty(json)) return null;
        Match m = Regex.Match(json, "\"" + Regex.Escape(key) + "\"\\s*:\\s*\"((?:\\\\.|[^\"\\\\])*)\"");
        if (!m.Success) return null;
        string v = m.Groups[1].Value;
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < v.Length; i++)
        {
            char c = v[i];
            if (c == '\\' && i + 1 < v.Length)
            {
                char n = v[++i];
                if (n == 'n') sb.Append('\n');
                else if (n == 'r') sb.Append('\r');
                else if (n == 't') sb.Append('\t');
                else if (n == 'u' && i + 4 < v.Length)
                {
                    int code;
                    if (int.TryParse(v.Substring(i + 1, 4), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out code))
                    {
                        sb.Append((char)code);
                        i += 4;
                    }
                }
                else sb.Append(n);
            }
            else sb.Append(c);
        }
        return sb.ToString();
    }

    private static bool IsHttpUrl(string url)
    {
        Uri u;
        return !string.IsNullOrWhiteSpace(url) && Uri.TryCreate(url.Trim(), UriKind.Absolute, out u) &&
               (u.Scheme == "http" || u.Scheme == "https");
    }

    private static bool IsNetworkAvailable()
    {
        try { return System.Net.NetworkInformation.NetworkInterface.GetIsNetworkAvailable(); }
        catch { return false; }
    }

    private static string QueryParam(string query, string key)
    {
        if (string.IsNullOrEmpty(query)) return null;
        if (query[0] == '?') query = query.Substring(1);
        foreach (string pair in query.Split('&'))
        {
            int eq = pair.IndexOf('=');
            string k = eq >= 0 ? pair.Substring(0, eq) : pair;
            string v = eq >= 0 ? pair.Substring(eq + 1) : "";
            try
            {
                k = Uri.UnescapeDataString(k.Replace('+', ' '));
                if (string.Equals(k, key, StringComparison.OrdinalIgnoreCase)) return Uri.UnescapeDataString(v.Replace('+', ' '));
            }
            catch { }
        }
        return null;
    }

    private static string FriendlyError(Exception ex, Uri target)
    {
        Exception root = ex;
        while (root is AggregateException && root.InnerException != null) root = root.InnerException;
        if (root is TaskCanceledException || root is TimeoutException || root is OperationCanceledException)
            return "Превышено время ожидания ответа от сайта (30 секунд).";
        if (root is WebException)
        {
            WebException we = (WebException)root;
            if (we.Status == WebExceptionStatus.NameResolutionFailure || we.Status == WebExceptionStatus.ProxyNameResolutionFailure)
                return "Не удалось найти сервер " + (target != null ? target.Host : "сайта") + ". Проверьте подключение к интернету и правильность адреса.";
            if (we.Status == WebExceptionStatus.ConnectFailure) return "Не удалось подключиться к серверу. Возможно, сайт заблокирован или недоступен.";
            if (we.Status == WebExceptionStatus.SecureChannelFailure || we.Status == WebExceptionStatus.TrustFailure) return "Ошибка защищённого соединения (SSL/TLS).";
            if (we.Status == WebExceptionStatus.Timeout) return "Сайт не ответил вовремя.";
        }
        string msg = root.Message;
        Exception inner = root.InnerException;
        while (inner != null) { msg = inner.Message; inner = inner.InnerException; }
        if (string.IsNullOrEmpty(msg)) msg = "Сетевая ошибка.";
        return "Не удалось загрузить страницу. " + msg;
    }

    private static string EscapeAttr(string s)
    {
        if (s == null) return "";
        return s.Replace("&", "&amp;").Replace("\"", "&quot;").Replace("<", "&lt;").Replace(">", "&gt;");
    }

    private static string HtmlEscape(string s)
    {
        if (s == null) return "";
        return s.Replace("&", "&amp;").Replace("<", "&lt;").Replace(">", "&gt;").Replace("\"", "&quot;").Replace("'", "&#39;");
    }

    private static string JsonString(string s)
    {
        if (s == null) return "\"\"";
        StringBuilder sb = new StringBuilder(s.Length + 8);
        sb.Append('"');
        foreach (char ch in s)
        {
            switch (ch)
            {
                case '"': sb.Append("\\\""); break;
                case '\\': sb.Append("\\\\"); break;
                case '\b': sb.Append("\\b"); break;
                case '\f': sb.Append("\\f"); break;
                case '\n': sb.Append("\\n"); break;
                case '\r': sb.Append("\\r"); break;
                case '\t': sb.Append("\\t"); break;
                default:
                    if (ch < 32 || ch == '<' || ch == '>' || ch == '\u2028' || ch == '\u2029')
                        sb.Append("\\u").Append(((int)ch).ToString("x4", CultureInfo.InvariantCulture));
                    else sb.Append(ch);
                    break;
            }
        }
        sb.Append('"');
        return sb.ToString();
    }

    private static int IndexOfIgnoreCase(string haystack, string needle, int start)
    {
        return haystack.IndexOf(needle, start, StringComparison.OrdinalIgnoreCase);
    }

    private static void SendText(HttpListenerContext ctx, int status, string contentType, string text)
    {
        try
        {
            byte[] bytes = Utf8.GetBytes(text ?? "");
            ctx.Response.StatusCode = status;
            ctx.Response.ContentType = contentType;
            ctx.Response.Headers["Cache-Control"] = "no-store";
            ctx.Response.ContentLength64 = bytes.Length;
            ctx.Response.OutputStream.Write(bytes, 0, bytes.Length);
            ctx.Response.OutputStream.Close();
        }
        catch { try { ctx.Response.Abort(); } catch { } }
    }

    private static string MimeFor(string ext)
    {
        switch ((ext ?? "").ToLowerInvariant())
        {
            case ".html": case ".htm": return "text/html";
            case ".css": return "text/css";
            case ".js": case ".mjs": case ".cjs": return "application/javascript";
            case ".json": return "application/json";
            case ".txt": case ".md": case ".log": return "text/plain";
            case ".xml": return "application/xml";
            case ".svg": return "image/svg+xml";
            case ".png": return "image/png";
            case ".jpg": case ".jpeg": return "image/jpeg";
            case ".gif": return "image/gif";
            case ".webp": return "image/webp";
            case ".avif": return "image/avif";
            case ".ico": return "image/x-icon";
            case ".bmp": return "image/bmp";
            case ".mp3": return "audio/mpeg";
            case ".wav": return "audio/wav";
            case ".ogg": return "audio/ogg";
            case ".m4a": return "audio/mp4";
            case ".mp4": return "video/mp4";
            case ".webm": return "video/webm";
            case ".mpd": return "application/dash+xml";
            case ".woff": return "font/woff";
            case ".woff2": return "font/woff2";
            case ".ttf": return "font/ttf";
            case ".otf": return "font/otf";
            case ".wasm": return "application/wasm";
            case ".pdf": return "application/pdf";
            case ".zip": return "application/zip";
            case ".rar": return "application/vnd.rar";
            case ".swf": return "application/x-shockwave-flash";
            default: return "application/octet-stream";
        }
    }
}
