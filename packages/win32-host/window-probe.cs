using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class WhaleForeground {
 [StructLayout(LayoutKind.Sequential)] public struct Rect { public int Left, Top, Right, Bottom; }
 public class Window { public string handle; public int pid,x,y,width,height; }
 public delegate bool EnumProc(IntPtr h,IntPtr p);
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint pid);
 [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr h,out Rect r);
 [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc cb,IntPtr p);
 [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
 [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
 [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr h,int index);
 [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h,int key,out int value,int size);
 [DllImport("dwmapi.dll",EntryPoint="DwmGetWindowAttribute")] static extern int DwmRect(IntPtr h,int key,out Rect value,int size);
 // Keep the callback rooted until the probe process exits.
 delegate void EventProc(IntPtr hook,uint evt,IntPtr hwnd,int obj,int child,uint thread,uint time);
 [DllImport("user32.dll")] static extern IntPtr SetWinEventHook(uint lo,uint hi,IntPtr module,EventProc cb,uint process,uint thread,uint flags);
 [StructLayout(LayoutKind.Sequential)] struct Message {public IntPtr hwnd;public uint message;public UIntPtr wParam;public IntPtr lParam;public uint time;public int x,y;public uint extra;}
 [DllImport("user32.dll")] static extern int GetMessage(out Message msg,IntPtr hwnd,uint min,uint max);
 [DllImport("user32.dll")] static extern IntPtr DispatchMessage(ref Message msg);
 [DllImport("user32.dll")] static extern bool PeekMessage(out Message msg,IntPtr hwnd,uint min,uint max,uint remove);
 [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr context);
 static readonly EventProc callback=Changed;
 [DllImport("user32.dll")] static extern bool PostThreadMessage(uint thread,uint msg,UIntPtr w,IntPtr l);
 [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();
 static uint ownerThread;static int petPid;static bool dirty;
 static void Changed(IntPtr hook,uint evt,IntPtr hwnd,int obj,int child,uint tid,uint time){
   if(hwnd==IntPtr.Zero || obj!=0 || child!=0)return;
   uint pid;GetWindowThreadProcessId(hwnd,out pid);
   if(!dirty && (evt==3 || pid!=petPid)){dirty=true;PostThreadMessage(ownerThread,0x8001,UIntPtr.Zero,IntPtr.Zero);}
 }
 public static void Start(int owner){
   ownerThread=GetCurrentThreadId();petPid=owner;try{SetProcessDpiAwarenessContext(new IntPtr(-4));}catch(EntryPointNotFoundException){}
   foreach(var range in new uint[][]{new uint[]{3,3},new uint[]{0x16,0x17},new uint[]{0x8000,0x8003},new uint[]{0x800B,0x800B}})
    if(SetWinEventHook(range[0],range[1],IntPtr.Zero,callback,0,0,2)==IntPtr.Zero)throw new InvalidOperationException("Window tracking unavailable");
 }
 public static bool WaitForChange(){
   dirty=false;Message msg;
   while(!dirty){
    if(GetMessage(out msg,IntPtr.Zero,0,0)<=0)return false;
    DispatchMessage(ref msg);
   }
   System.Threading.Thread.Sleep(16);
   while(PeekMessage(out msg,IntPtr.Zero,0,0,1))DispatchMessage(ref msg);
   return true;
 }
 public static Window Read(IntPtr h){Rect r;if(DwmRect(h,9,out r,16)!=0)GetWindowRect(h,out r);uint pid;GetWindowThreadProcessId(h,out pid);return new Window{handle=h.ToInt64().ToString(),pid=(int)pid,x=r.Left,y=r.Top,width=r.Right-r.Left,height=r.Bottom-r.Top};}
 public static Window[] Visible(){var list=new List<Window>();EnumWindows((h,p)=>{int cloaked;DwmGetWindowAttribute(h,14,out cloaked,4);
 if(IsWindowVisible(h)&&!IsIconic(h)&&cloaked==0&&(GetWindowLong(h,-20)&0x80)==0){var w=Read(h);if(w.width>=80&&w.height>=50)list.Add(w);}return list.Count<64;},IntPtr.Zero);return list.ToArray();}
}
