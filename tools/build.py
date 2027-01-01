from pathlib import Path
import ctypes as ct, os, sys, uuid, shutil, hashlib, json, re, math, warnings
warnings.filterwarnings('ignore',category=DeprecationWarning)
import msilib as m
from msilib import schema,sequence
from PIL import Image,ImageDraw,ImageFont

ROOT=Path(__file__).resolve().parents[1]
APP=ROOT/'app'
BASE=Path(__file__).resolve().parent
PRODUCT='{E1407914-849F-4540-8144-E8541E502C96}'
UPGRADE='{7E34E979-72F3-46FB-9C9A-D7D77720F9B9}'
VERSION='1.4.0'
BRAND='绮影 · 立绘工坊'
MSI=ct.WinDLL('msi')
def guid(text):return '{'+str(uuid.uuid5(uuid.UUID(UPGRADE),text)).upper()+'}'
def check(n):
 if n:raise OSError(n,ct.FormatError(n))
def init(leaf):
 # Set the database code page while the string pool is still empty, so
 # display names, prompts and long file names are independent of host locale.
 h=ct.c_uint();si=ct.c_uint();idt=Path('lang.idt');idt.write_bytes(b'\r\n\r\n936\t_ForceCodepage\r\n')
 check(MSI.MsiOpenDatabaseW(str(leaf),ct.c_void_p(3),ct.byref(h)))
 try:
  check(MSI.MsiDatabaseImportW(h,str(Path.cwd()),idt.name))
  check(MSI.MsiGetSummaryInformationW(h,None,18,ct.byref(si)))
  for pid,value in [(1,936),(2,'Installation Database'),(3,BRAND),(4,'Qiying Studio'),(5,'Qiying, Portrait Studio'),(6,'绮影立绘工坊离线安装程序'),(7,'Intel;2052'),(9,m.gen_uuid()),(14,500),(15,10),(18,'Qiying Studio Installer')]:
   typ=2 if pid==1 else (3 if isinstance(value,int) else 30)
   check(MSI.MsiSummaryInfoSetPropertyW(si,pid,typ,value if typ!=30 else 0,None,value if typ==30 else None))
  check(MSI.MsiSummaryInfoPersist(si));check(MSI.MsiDatabaseCommit(h))
 finally:
  if si.value:MSI.MsiCloseHandle(si)
  MSI.MsiCloseHandle(h)
 db=m.OpenDatabase(str(leaf),m.MSIDBOPEN_TRANSACT)
 for t in schema.tables:t.create(db)
 m.add_data(db,'_Validation',schema._Validation_records)
 return db

def banner():
 w,h=1200,210;im=Image.new('RGB',(w,h));d=ImageDraw.Draw(im)
 for x in range(w):
  f=x/w;d.line((x,0,x,h),fill=tuple(round(a*(1-f)+b*f) for a,b in zip((47,31,89),(102,65,179))))
 for x,y,r in [(1060,365,350),(1080,388,345),(945,370,288),(1160,-170,324)]:d.ellipse((x-r,y-r,x+r,y+r),outline='#9073cc',width=2)
 for x,y,r in [(827,87,9),(891,145,16),(983,63,5),(1120,83,12),(1080,162,5),(728,153,4),(775,52,4),(1150,33,4),(1008,178,10)]:
  d.polygon([(x,y-r),(x+r*.25,y-r*.22),(x+r*.8,y),(x+r*.25,y+r*.22),(x,y+r),(x-r*.25,y+r*.22),(x-r*.8,y),(x-r*.25,y-r*.22)],fill='#ffdda0')
 icon=Image.open(APP/'assets/studio.png').convert('RGBA').resize((122,122),Image.Resampling.LANCZOS);im.paste(icon,(58,44),icon)
 d.text((218,33),BRAND,font=ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc',58),fill='white');d.text((222,125),'Q I Y I N G    /    P O R T R A I T   S T U D I O       '+VERSION,font=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',21),fill='#e4d7ff')
 im.save('banner.bmp');im.save('banner.png')

def ui(add,space_mb):
 banner();add('Binary',('Banner',m.Binary('banner.bmp')))
 add('TextStyle',('Normal','Microsoft YaHei UI',9,0x37282f,0),('Title','Microsoft YaHei UI',13,0x783e50,1),('Small','Microsoft YaHei UI',8,0x706265,0))
 add('CheckBox',('DESKTOPLINK','1'))
 def dialog(name,first,default,cancel,flags=3):
  add('Dialog',(name,50,50,400,268,flags,'[ProductName]  |  安装程序',first,default,cancel))
  def ctl(key,kind,x,y,w,h,text,nxt=None,prop=None,attrs=3):add('Control',(name,key,kind,x,y,w,h,attrs,prop,text,nxt,None))
  def button(key,x,label,nxt,action='Return',order=1):
   ctl(key,'PushButton',x,232,74,23,label,nxt)
   add('ControlEvent',(name,key,'EndDialog',action,'1',order))
  ctl('Brand','Bitmap',0,0,400,70,'Banner',attrs=1);ctl('Divider','Line',0,220,400,1,None)
  return ctl,button
 ctl,button=dialog('Welcome','Install','Install','Cancel');ctl('Title','Text',20,83,360,26,'{\u0026Title}安装绮影立绘工坊')
 ctl('Intro','Text',20,113,360,32,f'立绘与舞台可搭配背景、角色和文字，裁剪后保存或复制 PNG。\r\n安装到当前账户，约需 {space_mb} MB 磁盘空间。')
 ctl('Where','Text',20,149,360,22,'{\u0026Small}安装位置：[INSTALLDIR]')
 ctl('Shortcut','CheckBox',20,172,340,19,'在桌面创建快捷方式','Install','DESKTOPLINK')
 ctl('Copyright','Text',20,196,365,18,'{\u0026Small}非官方工具。游戏素材版权归原权利人所有，请在授权范围内使用。')
 button('Install',220,'安装(&I)','Cancel');button('Cancel',304,'取消(&C)','Shortcut','Exit')
 ctl,button=dialog('Maintain','Repair','Cancel','Cancel');ctl('Title','Text',20,88,360,26,'{\u0026Title}已安装绮影立绘工坊')
 ctl('Body','Text',20,123,360,68,'修复将重新安装程序和内置素材。\r\n卸载将移除工坊及快捷方式，不会删除另存的图片或浏览器草稿。\r\n操作前请先关闭工坊窗口。')
 add('ControlEvent',('Maintain','Repair','[REINSTALL]','ALL','1',1),('Maintain','Repair','[REINSTALLMODE]','amus','1',2),('Maintain','Remove','[REMOVE]','ALL','1',1))
 button('Repair',136,'修复(&R)','Remove',order=3);button('Remove',220,'卸载(&U)','Cancel',order=2);button('Cancel',304,'取消(&C)','Repair','Exit')
 ctl,button=dialog('Progress','Cancel','Cancel','Cancel',1);ctl('Title','Text',20,91,356,25,'{\u0026Title}正在更新本机文件')
 ctl('Action','Text',20,130,360,20,'正在准备…');ctl('Bar','ProgressBar',20,158,360,14,None,attrs=65537)
 ctl('Help','Text',20,185,355,20,'{\u0026Small}请稍候，所有运行所需的文件均已包含在安装包内。')
 add('EventMapping',('Progress','Action','ActionText','Text'),('Progress','Bar','SetProgress','Progress'));button('Cancel',304,'取消(&C)','Cancel','Exit')
 for name,title,body in [('Done','安装完成','从开始菜单打开「绮影立绘工坊」。\r\n推荐使用 Windows 10 / 11 和 Microsoft Edge。'),('Removed','卸载完成','绮影立绘工坊及其快捷方式已移除。'),('Failed','操作未能完成','请检查当前账户是否有安装权限、磁盘空间是否充足，并关闭工坊后重试。'),('Canceled','已取消操作','安装程序已退出。')]:
  ctl,button=dialog(name,'Finish','Finish','Finish');ctl('Title','Text',20,91,355,28,'{\u0026Title}'+title);ctl('Message','Text',20,131,360,68,body);button('Finish',304,'完成(&F)','Finish')
 add('InstallUISequence',('Welcome','NOT Installed AND NOT REMOVE AND NOT REINSTALL AND UILevel >= 5',1230),('Maintain','Installed AND NOT REMOVE AND NOT REINSTALL AND UILevel >= 5',1240),('Progress','UILevel >= 5',1260),('Done',None,-1),('Failed',None,-3),('Canceled',None,-2))
 # One termination dialog per exit code. Pick the uninstall text by condition.
 add('Control',('Done','RemoveTitle','Text',20,91,355,28,2,None,'{\u0026Title}卸载完成',None,None),('Done','RemoveText','Text',20,131,360,64,2,None,'绮影立绘工坊及其快捷方式已移除。',None,None))
 add('ControlCondition',*(( 'Done',key,op,'REMOVE ~= "ALL"') for key,op in [('Title','Hide'),('Message','Hide'),('RemoveTitle','Show'),('RemoveText','Show')]))
 add('ActionText',*((act,label,None) for act,label in [('InstallFiles','正在安装程序和角色素材…'),('RemoveFiles','正在移除旧文件…'),('CreateShortcuts','正在创建快捷方式…'),('RemoveShortcuts','正在移除快捷方式…'),('InstallFinalize','正在完成操作…'),('InstallValidate','正在核对安装空间…')]))

def build():
 job=BASE/('build-'+uuid.uuid4().hex[:8]);job.mkdir(parents=True);os.chdir(job);print(job,flush=True)
 name='QiyingStudio.msi';db=init(name)
 def add(table,*rows):m.add_data(db,table,rows)
 add('Property',('ProductCode',PRODUCT),('ProductLanguage','2052'),('ProductName',BRAND),('ProductVersion',VERSION),('UpgradeCode',UPGRADE),('Manufacturer','Qiying Studio'),('DefaultUIFont','Normal'),('DESKTOPLINK','1'),('ARPPRODUCTICON','Qiying.ico'),('ARPNOMODIFY','1'),('INSTALLLEVEL','1'),('SecureCustomProperties','INSTALLDIR;DESKTOPLINK;LINKDESK;LINKMENU;OLDER;NEWER'))
 add('Icon',('Qiying.ico',m.Binary(str(APP/'assets/studio.ico'))))
 add('Upgrade',(UPGRADE,None,VERSION,None,1,None,'OLDER'),(UPGRADE,VERSION,None,None,2,None,'NEWER'))
 add('LaunchCondition',('NOT NEWER OR Installed','已经安装较新版本。请使用该版本的安装程序。'))
 add('Directory',('TARGETDIR',None,'SourceDir'),('LocalAppDataFolder','TARGETDIR','.'),('ProgramsHome','LocalAppDataFolder','Programs'),('INSTALLDIR','ProgramsHome','QIYING|QiyingStudio'),('Images','INSTALLDIR','assets'),('DesktopFolder','TARGETDIR','.'),('ProgramMenuFolder','TARGETDIR','.'),('LINKDESK','DesktopFolder','.'),('LINKMENU','ProgramMenuFolder','.'))
 add('Directory',('Stages','Images','stages'))
 add('Feature',('Studio',None,'绮影立绘工坊',None,1,1,'INSTALLDIR',8))
 def component(id,directory,cond=None):
  key='Key_'+id
  add('Component',(id,guid(id),directory,4,cond,key));add('FeatureComponents',('Studio',id));add('Registry',(key,1,r'Software\QiyingStudio\Components',id,'[ProductVersion]',id))
 for cid,dest in [('StartLink','LINKMENU'),('DesktopLink','LINKDESK')]:
  component(cid,dest,'DESKTOPLINK = "1"' if cid=='DesktopLink' else None)
  add('Shortcut',(cid,dest,'QIYING|绮影立绘工坊',cid,'[#Launcher]',None,'绮影 · 立绘工坊',None,'Qiying.ico',0,1,'INSTALLDIR'))
 for t in ('InstallExecuteSequence','InstallUISequence','AdminExecuteSequence','AdminUISequence','AdvtExecuteSequence'):
  for act,cond,num in getattr(sequence,t):
   if num<0:continue
   if act=='LaunchConditions':num=300
   if act=='RemoveExistingProducts':num=1520;cond='OLDER'
   add(t,(act,cond,num))
 # Only the explicitly enumerated offline editor is shipped. No user profiles,
 # extraction folders, local saves or other game files can enter the CAB.
 cast='ema hiro alisa anan coco hanna leia margo meruru miria nanoka noah sherry'.split()
 models=cast+['creature'+x for x in cast]+['jailer','warden','yuki']
 files=['立绘工坊.exe','app.js','index.html','witch.js','patches.js','style.css','engine.js','assets/cast.js','assets/studio.png','assets/studio.ico']+['assets/'+id+ext for id in models for ext in ('.js','.png')]
 files.extend(['moods.js','gallery.js'])
 # Preserve the original file order and component GUIDs on upgrade.
 files.extend(['stage.js','stage.css','crop.js','crop.css','assets/stages/list.js'])
 stage_dir=APP/'assets/stages'
 index=(stage_dir/'list.js').read_text('utf8').split('=',1)[1].strip().removesuffix(';')
 stages=json.loads(index)
 resources=[row['src'] for row in stages]
 resources.extend(row['thumb'] for row in stages if not row['thumb'].startswith('data:image/webp;base64,'))
 available={p.relative_to(APP).as_posix() for p in stage_dir.iterdir() if p.suffix.lower() in ('.js','.webp') and p.name!='list.js'}
 if not stages or set(resources)!=available:
  raise ValueError('舞台背景与索引不一致，请重新生成背景库。')
 files.extend(sorted(resources))
 folders={'.':'INSTALLDIR','assets':'Images','assets/stages':'Stages'}
 if len(set(files))!=len(files) or any(not (APP/f).is_file() or (APP/f).is_symlink() for f in files):
  raise ValueError('发行文件缺失、重复或为符号链接。')
 ui(add,math.ceil(sum((APP/f).stat().st_size for f in files)/10_000_000)*10)
 cabinet=[];manifest={};Path('input').mkdir()
 for i,rel in enumerate(files,1):
  f=APP/rel;key='Launcher' if i==1 else 'File%03d'%i
  directory=folders[Path(rel).parent.as_posix()]
  cid='C_'+key if directory!='Stages' else 'Stage_'+uuid.uuid5(uuid.UUID(UPGRADE),rel).hex
  component(cid,directory)
  leaf=f.name;short=leaf if re.fullmatch(r'[a-zA-Z0-9]{1,8}\.[a-zA-Z0-9]{1,3}',leaf) else 'Q%05d%s|%s'%(i,f.suffix[:4],leaf)
  add('File',(key,cid,short,f.stat().st_size,None,None,16384,i));dst=Path('input')/key;shutil.copyfile(f,dst);cabinet.append((str(dst),key));manifest[rel]=hashlib.sha256(dst.read_bytes()).hexdigest()
  hv=(ct.c_uint*5)(20,0,0,0,0);check(MSI.MsiGetFileHashW(str(dst.absolute()),0,ct.byref(hv)));add('MsiFileHash',(key,0,*[ct.c_int(x).value for x in hv[1:]]))
 Path('payload.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf8');db.Commit()
 print('Embedding',len(files),'files',flush=True);m.FCICreate('studio.cab',cabinet);add('Media',(1,len(files),None,'#studio.cab',None,None));m.add_stream(db,'studio.cab','studio.cab');db.Commit();del add,db
 print('Built',Path(name).absolute(),Path(name).stat().st_size,flush=True)
if __name__=='__main__':build()
