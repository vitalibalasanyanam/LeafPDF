using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;

[assembly: AssemblyTitle("LeafPDF")]
[assembly: AssemblyDescription("Offline PDF editor")]
[assembly: AssemblyVersion("1.1.0.0")]
[assembly: AssemblyCopyright("Copyright 2026 LeafPDF contributors")]

static class LeafPDF
{
    [STAThread]
    static void Main()
    {
        try
        {
            // Each launch restores a fresh copy from the embedded resource.
            string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "LeafPDF");
            Directory.CreateDirectory(dir);
            string page = Path.Combine(dir, "LeafPDF.html");
            using (var input = Assembly.GetExecutingAssembly().GetManifestResourceStream("LeafPDF.html"))
            using (var output = File.Create(page))
                input.CopyTo(output);

            foreach (var folder in new[] { Environment.SpecialFolder.ProgramFilesX86, Environment.SpecialFolder.ProgramFiles })
            {
                string edge = Path.Combine(Environment.GetFolderPath(folder), @"Microsoft\Edge\Application\msedge.exe");
                if (File.Exists(edge))
                {
                    Process.Start(edge, "--app=\"" + new Uri(page).AbsoluteUri + "\"");
                    return;
                }
            }
            Process.Start(new ProcessStartInfo(page) { UseShellExecute = true });
        }
        catch (Exception ex)
        {
            MessageBox.Show(ex.Message + "\n\nYou can also open the standalone HTML edition directly in your browser.",
                "LeafPDF", MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
}
