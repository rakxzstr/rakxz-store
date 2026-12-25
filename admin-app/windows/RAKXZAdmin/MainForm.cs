using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using System.Drawing;
using System;
using System.Windows.Forms;

namespace RAKXZAdmin;

public sealed class MainForm : Form
{
    private const string Home = "https://rakxzstore.my.id/admin";
    private readonly WebView2 browser = new();
    private readonly ToolStripStatusLabel status = new("Menghubungkan ke panel admin…");

    public MainForm()
    {
        Text = "RAKXZ STORE — Admin";
        StartPosition = FormStartPosition.CenterScreen;
        MinimumSize = new Size(900, 620);
        Size = new Size(1280, 820);
        BackColor = Color.FromArgb(251, 243, 222);
        Font = new Font("Segoe UI", 9F);
        BuildChrome();
        Shown += async (_, _) => await StartBrowser();
    }

    private void BuildChrome()
    {
        var header = new Panel { Dock = DockStyle.Top, Height = 66, BackColor = Color.FromArgb(255, 253, 245), Padding = new Padding(20, 8, 16, 8) };
        var brand = new Label { Text = "RAKXZ ADMIN", AutoSize = true, Font = new Font("Segoe UI", 15, FontStyle.Bold), ForeColor = Color.FromArgb(25, 25, 25), Location = new Point(20, 8) };
        var sub = new Label { Text = "Control Panel", AutoSize = true, ForeColor = Color.FromArgb(110, 105, 90), Location = new Point(21, 37) };
        var refresh = new Button { Text = "↻  Refresh", Width = 112, Height = 38, Anchor = AnchorStyles.Top | AnchorStyles.Right, FlatStyle = FlatStyle.Flat, BackColor = Color.FromArgb(255, 245, 225), ForeColor = Color.FromArgb(210, 55, 43), Font = new Font("Segoe UI", 9, FontStyle.Bold), Location = new Point(ClientSize.Width - 132, 14) };
        refresh.FlatAppearance.BorderSize = 0;
        refresh.Click += (_, _) => { if (browser.CoreWebView2 != null) browser.CoreWebView2.Reload(); };
        header.Resize += (_, _) => refresh.Left = header.ClientSize.Width - refresh.Width - 16;
        header.Controls.Add(brand); header.Controls.Add(sub); header.Controls.Add(refresh);

        var footer = new StatusStrip { BackColor = Color.FromArgb(255, 253, 245), SizingGrip = false };
        footer.Items.Add(status);
        browser.Dock = DockStyle.Fill;
        Controls.Add(browser);
        Controls.Add(footer);
        Controls.Add(header);
    }

    private async System.Threading.Tasks.Task StartBrowser()
    {
        try
        {
            await browser.EnsureCoreWebView2Async();
            browser.CoreWebView2.Settings.AreDevToolsEnabled = false;
            browser.CoreWebView2.Settings.AreDefaultContextMenusEnabled = true;
            browser.CoreWebView2.NavigationStarting += (_, e) =>
            {
                if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out var uri)) { e.Cancel = true; return; }
                if (uri.Scheme != Uri.UriSchemeHttps || !uri.Host.Equals("rakxzstore.my.id", StringComparison.OrdinalIgnoreCase))
                {
                    e.Cancel = true;
                    if (uri.Scheme == Uri.UriSchemeHttps) System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(uri.ToString()) { UseShellExecute = true });
                }
                status.Text = "Memuat halaman…";
            };
            browser.CoreWebView2.NavigationCompleted += (_, e) => status.Text = e.IsSuccess ? "Terhubung" : "Koneksi gagal — periksa internet lalu refresh.";
            browser.Source = new Uri(Home);
        }
        catch (Exception ex)
        {
            status.Text = "WebView2 belum tersedia. Instal Microsoft Edge WebView2 Runtime.";
            MessageBox.Show("Tidak dapat memulai WebView2. Pastikan Microsoft Edge WebView2 Runtime terpasang.\n\n" + ex.Message, "RAKXZ Admin", MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    protected override bool ProcessCmdKey(ref Message msg, Keys keyData)
    {
        if (keyData == Keys.Alt | keyData == Keys.Left)
        {
            if (browser.CoreWebView2?.CanGoBack == true) browser.CoreWebView2.GoBack();
            return true;
        }
        if (keyData == (Keys.Control | Keys.R)) { browser.CoreWebView2?.Reload(); return true; }
        return base.ProcessCmdKey(ref msg, keyData);
    }
}
