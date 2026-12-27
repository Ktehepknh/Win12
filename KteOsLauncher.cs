// KteOs 12 launcher: starts the local KteOsServer hidden and opens KteOs as a standalone window.
// Build (Windows, .NET Framework 4.x):
//   csc.exe /nologo /optimize+ /target:winexe /win32icon:kteos.ico /out:KteOs.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll KteOsLauncher.cs
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Threading;
using System.Windows.Forms;

internal static class KteOsLauncher
{
    private const int AppPort = 8765;
    private const int ProxyPort = 8766;
    private const string AppTitle = "KteOs 12";

    private static string AppUrl
    {
        get { return "http://127.0.0.1:" + AppPort + "/"; }
    }

    [STAThread]
    private static int Main(string[] args)
    {
        bool noBrowser = false;
        bool waitForever = false;
        for (int i = 0; i < args.Length; i++)
        {
            string a = args[i].ToLowerInvariant();
            if (a == "--no-browser" || a == "/server" || a == "/noshow") noBrowser = true;
            if (a == "--wait" || a == "/wait") waitForever = true;
        }

        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        // For a drive root ("D:\") keep the trailing slash, otherwise paths become drive-relative.
        if (baseDir.Length > 3) baseDir = baseDir.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar);
        string serverExe = Path.Combine(baseDir, "KteOsServer.exe");
        if (!File.Exists(serverExe))
        {
            ShowError("Не найден файл KteOsServer.exe.\n\nОн должен находиться в одной папке с KteOs.exe:\n" + baseDir);
            return 1;
        }

        Process serverProcess = null;
        if (!IsServerRunning())
        {
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo();
                psi.FileName = serverExe;
                psi.Arguments = "--root \"" + baseDir + "\" --port " + AppPort + " --proxy-port " + ProxyPort;
                psi.WorkingDirectory = baseDir;
                psi.UseShellExecute = false;
                psi.CreateNoWindow = true;
                psi.WindowStyle = ProcessWindowStyle.Hidden;
                serverProcess = Process.Start(psi);
            }
            catch (Exception ex)
            {
                ShowError("Не удалось запустить локальный сервер KteOsServer.exe.\n\n" + ex.Message);
                return 1;
            }

            bool ready = false;
            for (int i = 0; i < 70; i++)
            {
                Thread.Sleep(150);
                if (IsServerRunning()) { ready = true; break; }
                if (serverProcess != null && serverProcess.HasExited && i > 6) break;
            }
            if (!ready)
            {
                ShowError("Не удалось запустить локальный сервер KteOs (порт " + AppPort + " или " + ProxyPort + ").\n\n" +
                          "Возможные причины:\n" +
                          "• порт уже занят другой программой;\n" +
                          "• запуск заблокирован антивирусом или брандмауэром.\n\n" +
                          "Подробности записаны в журнал:\n" +
                          Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KteOs", "server.log"));
                return 1;
            }
        }

        if (noBrowser)
        {
            if (waitForever && serverProcess != null)
            {
                serverProcess.WaitForExit();
            }
            return 0;
        }

        string browser = FindChromium();
        string profile = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "KteOs", "WebApp");
        try { Directory.CreateDirectory(profile); } catch { }

        Rectangle wa = Rectangle.Empty;
        try { wa = Screen.PrimaryScreen.WorkingArea; } catch { }
        int winW = 1440, winH = 900;
        if (wa.Width > 0 && wa.Height > 0)
        {
            winW = Math.Min(1440, Math.Max(800, wa.Width - 60));
            winH = Math.Min(900, Math.Max(600, wa.Height - 60));
        }

        bool launched = false;
        if (browser != null)
        {
            try
            {
                string browserArgs = "--app=" + AppUrl +
                                     " --user-data-dir=\"" + profile + "\"" +
                                     " --window-size=" + winW + "," + winH +
                                     " --no-first-run --no-default-browser-check --disable-background-mode";
                ProcessStartInfo psi = new ProcessStartInfo(browser, browserArgs);
                psi.UseShellExecute = false;
                psi.WorkingDirectory = baseDir;
                Process.Start(psi);
                launched = true;
            }
            catch
            {
                launched = false;
            }
        }

        if (!launched)
        {
            // Нет Chromium-браузера или не удалось его запустить — открываем в браузере по умолчанию.
            try
            {
                ProcessStartInfo psi = new ProcessStartInfo(AppUrl);
                psi.UseShellExecute = true;
                Process.Start(psi);
            }
            catch (Exception ex)
            {
                ShowError("KteOs запущен, но не удалось открыть окно приложения.\n\nОткройте вручную адрес:\n" + AppUrl + "\n\n" + ex.Message);
                return 1;
            }
        }

        return 0;
    }

    private static bool IsServerRunning()
    {
        HttpWebResponse resp = null;
        try
        {
            HttpWebRequest req = (HttpWebRequest)WebRequest.Create("http://127.0.0.1:" + AppPort + "/api/status");
            req.Method = "GET";
            req.Proxy = null;
            req.Timeout = 900;
            req.ReadWriteTimeout = 900;
            req.KeepAlive = false;
            req.Accept = "application/json";
            resp = (HttpWebResponse)req.GetResponse();
            if (resp.StatusCode != HttpStatusCode.OK) return false;
            using (StreamReader sr = new StreamReader(resp.GetResponseStream()))
            {
                string text = sr.ReadToEnd();
                return text.IndexOf("\"ok\":true", StringComparison.Ordinal) >= 0 &&
                       text.IndexOf("\"proxyOrigin\"", StringComparison.Ordinal) >= 0;
            }
        }
        catch
        {
            return false;
        }
        finally
        {
            try { if (resp != null) resp.Close(); } catch { }
        }
    }

    private static string FindChromium()
    {
        string[] candidates = new string[]
        {
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Google\Chrome\Application\chrome.exe"),
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Google\Chrome\Application\chrome.exe"),
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Google\Chrome\Application\chrome.exe"),
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), @"Microsoft\Edge\Application\msedge.exe"),
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86), @"Microsoft\Edge\Application\msedge.exe"),
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Microsoft\Edge\Application\msedge.exe"),
            @"C:\Program Files\Yandex\YandexBrowser\Application\browser.exe",
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Yandex\YandexBrowser\Application\browser.exe"),
            Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Chromium\Application\chrome.exe")
        };

        // Сначала пробуем найти браузер в реестре (App Paths) — на случай нестандартной установки.
        string fromRegistry = FindInAppPaths("chrome.exe");
        if (!string.IsNullOrEmpty(fromRegistry)) return fromRegistry;
        fromRegistry = FindInAppPaths("msedge.exe");
        if (!string.IsNullOrEmpty(fromRegistry)) return fromRegistry;

        for (int i = 0; i < candidates.Length; i++)
        {
            try
            {
                if (!string.IsNullOrEmpty(candidates[i]) && File.Exists(candidates[i])) return candidates[i];
            }
            catch { }
        }
        return null;
    }

    private static string Combine(string dir, string tail)
    {
        if (string.IsNullOrEmpty(dir)) return null;
        try { return Path.Combine(dir, tail); } catch { return null; }
    }

    private static string FindInAppPaths(string exeName)
    {
        try
        {
            using (Microsoft.Win32.RegistryKey key = Microsoft.Win32.Registry.LocalMachine.OpenSubKey(
                @"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exeName))
            {
                if (key != null)
                {
                    string p = key.GetValue(null) as string;
                    if (!string.IsNullOrEmpty(p))
                    {
                        p = p.Trim().Trim('"');
                        if (File.Exists(p)) return p;
                    }
                }
            }
        }
        catch { }
        return null;
    }

    private static void ShowError(string text)
    {
        try
        {
            MessageBox.Show(text, AppTitle, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
        catch { }
    }
}
