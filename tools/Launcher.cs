using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
class Studio {
    [STAThread] static void Main() {
        string dir=AppDomain.CurrentDomain.BaseDirectory;
        string path=Path.Combine(dir,"index.html");
        try {
            if(!File.Exists(path)||!File.Exists(Path.Combine(dir,"assets","cast.js")))throw new Exception("请将启动程序与 index.html、assets 放在同一目录。");
            foreach(string home in new[]{Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)}) {
                string edge=Path.Combine(home,"Microsoft","Edge","Application","msedge.exe");
                if(File.Exists(edge)) {
                    Process.Start(new ProcessStartInfo(edge,"--app=\""+new Uri(path).AbsoluteUri+"\" --window-size=1360,900") {UseShellExecute=false, WorkingDirectory=dir});return;
                }
            }
            Process.Start(new ProcessStartInfo(path){UseShellExecute=true});
        } catch(Exception e) { MessageBox.Show(e.Message,"绮影 · 立绘工坊"); }
    }
}
