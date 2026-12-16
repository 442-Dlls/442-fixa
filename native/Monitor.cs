using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
class Monitor442 {
  [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr window,out uint id);
  [DllImport("user32.dll",CharSet=CharSet.Unicode)] static extern int GetWindowText(IntPtr window,StringBuilder text,int count);
  static bool Game(string name){return name.StartsWith("FiveM",StringComparison.OrdinalIgnoreCase)&&name.IndexOf("ROS",StringComparison.OrdinalIgnoreCase)<0&&name.IndexOf("Chrome",StringComparison.OrdinalIgnoreCase)<0&&name.IndexOf("Crash",StringComparison.OrdinalIgnoreCase)<0&&name.IndexOf("Subprocess",StringComparison.OrdinalIgnoreCase)<0;}
  static int Main(string[] args){
    bool once=args.Length>0&&args[0]=="--once";Process parent=null;
    if(args.Length>0&&!once){try{parent=Process.GetProcessById(int.Parse(args[0]));}catch{return 0;}}
    do{
      if(parent!=null){try{if(parent.HasExited)return 0;}catch{return 0;}}
      bool running=false,active=false,error=false;
      try{
        var games=new HashSet<int>();
        foreach(var process in Process.GetProcesses())using(process){try{if(Game(process.ProcessName)){running=true;games.Add(process.Id);}}catch{}}
        var window=GetForegroundWindow();uint id;GetWindowThreadProcessId(window,out id);
        active=games.Contains((int)id);
        if(!active){try{using(var foreground=Process.GetProcessById((int)id)){var name=foreground.ProcessName;active=Game(name)||(running&&(name.Equals("GTA5",StringComparison.OrdinalIgnoreCase)||name.Equals("GTA5_Enhanced",StringComparison.OrdinalIgnoreCase)));}}catch{}}
        var title=new StringBuilder(512);GetWindowText(window,title,title.Capacity);
        if(title.ToString().IndexOf("FiveM",StringComparison.OrdinalIgnoreCase)>=0)active=true;
        running=running||active;
      }catch{error=true;}
      try{Console.WriteLine("{\"running\":"+running.ToString().ToLowerInvariant()+",\"active\":"+active.ToString().ToLowerInvariant()+",\"error\":"+error.ToString().ToLowerInvariant()+"}");}catch{return 0;}
      if(once)break;Thread.Sleep(650);
    }while(true);
    return 0;
  }
}
