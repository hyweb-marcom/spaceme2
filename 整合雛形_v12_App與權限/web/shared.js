/* SpaceMe v10 shared demo store.
   預約介面、中控台、IoT 面板共用同一份資料（瀏覽器 localStorage），
   同一個網址底下開的分頁會即時同步。正式版改接 SpaceMe API。 */
(function(){
"use strict";
var KEY="spaceme-v10";
function pad(n){return (n<10?"0":"")+n}
function iso(d){return d.getFullYear()+"-"+pad(d.getMonth()+1)+"-"+pad(d.getDate())}
var TODAY=iso(new Date());
function addDays(s,n){var d=new Date(s+"T00:00");d.setDate(d.getDate()+n);return iso(d)}
function hm(m){return pad(Math.floor(m/60))+":"+pad(m%60)}
function nowMin(){var d=new Date();return d.getHours()*60+d.getMinutes()}
function h32(s){var h=2166136261;for(var i=0;i<s.length;i++)h=Math.imul(h^s.charCodeAt(i),16777619);return h>>>0}
function stamp(date,min){var d=new Date((date||TODAY)+"T00:00");d.setMinutes(min==null?nowMin():min);return d.toISOString()}

var CHN={inapp:"站內",email:"Email",sms:"簡訊",line:"LINE",teams:"Teams",push:"App 推播"};
var RT=["sms","line","teams","push"];
var SITE={corp:{n:"企業",ch:["inapp","email","teams","push"],auth:"corp"},lib:{n:"圖書館",ch:["inapp","push","email","line","sms"],auth:"lib"},pub:{n:"對外開放場地",ch:["inapp","push","email","sms","line"],auth:"pub"}};
var EVK={book:["預約","預約成功",0],bookfail:["預約","週期預約部分未成立",1],change:["預約","預約變更、延長與取消",0],admin:["預約","管理員取消或場地停用",1],invite:["預約","與會者邀請寄送結果",0],
  remind:["報到與使用","報到提醒（開始前 15 分）",0],release:["報到與使用","即將釋出（寬限剩 5 分）",1],endsoon:["報到與使用","即將結束（結束前 5 分）",0],idle:["報到與使用","無人提前釋出",1],
  vio:["違規","記點、停權與申訴",1],acct:["帳號","帳號安全、審核與停用",1],news:["公告","館別公告",0]};
var TYPE_N={seat:"座位",room:"會議室",booth:"電話亭"};
var ROLES={sys:{n:"系統管理員",d:"全部權限"},site:{n:"館別管理員",d:"總部園區、東區據點"},desk:{n:"現場人員",d:"報到、現場處理"},audit:{n:"稽核唯讀",d:"只能查看與匯出"}};
var PERM={sys:"*",
  site:["acct.edit","app.review","appeal.review","bk.cancel","space.edit","notice.publish","checkin.proxy","vio.edit","card.edit","req.handle","noti.retry"],
  desk:["checkin.proxy","card.edit","bk.cancel"],audit:[]};

/* demo catalogue (mirrors the booking prototype's floors) */
var SPACES={"R-01":["大會議室","room","總部園區 A棟 3F"],"R-02":["討論室","room","總部園區 A棟 3F"],"R-03":["沙發交流區","room","總部園區 A棟 3F"],"P-01":["電話亭 1","booth","總部園區 A棟 3F"],"P-02":["電話亭 2","booth","總部園區 A棟 3F"],"P-03":["電話亭 3","booth","總部園區 A棟 3F"],
  "A-01":["座位 A-01","seat","總部園區 A棟 3F"],"A-03":["座位 A-03","seat","總部園區 A棟 3F"],"B-02":["座位 B-02","seat","總部園區 A棟 3F"],"C-04":["座位 C-04","seat","總部園區 A棟 3F"],"D-02":["座位 D-02","seat","總部園區 A棟 3F"],
  "5F-R-11":["大會議室","room","總部園區 A棟 5F"],"5F-R-12":["會議室 B","room","總部園區 A棟 5F"],"5F-R-13":["討論室 1","room","總部園區 A棟 5F"],"5F-R-14":["討論室 2","room","總部園區 A棟 5F"],"5F-P-11":["電話亭 A","booth","總部園區 A棟 5F"],"5F-P-12":["電話亭 B","booth","總部園區 A棟 5F"],
  "E2-R-21":["多功能室","room","東區據點 2F"],"E2-R-22":["討論室 1","room","東區據點 2F"],"E2-R-23":["討論室 2","room","東區據點 2F"],"E2-P-21":["專注艙","booth","東區據點 2F"],
  "B2-R-31":["國際會議廳","room","總部園區 B棟 2F"],"B2-R-32":["會議室 1","room","總部園區 B棟 2F"],"B2-R-33":["會議室 2","room","總部園區 B棟 2F"],"B2-P-31":["電話亭","booth","總部園區 B棟 2F"],
  "C12-R-41":["專案室 1","room","總部園區 C棟 12F"],"C12-R-42":["專案室 2","room","總部園區 C棟 12F"],"C12-R-43":["實驗討論室","room","總部園區 C棟 12F"],"C12-P-41":["專注艙 A","booth","總部園區 C棟 12F"],"C12-P-42":["專注艙 B","booth","總部園區 C棟 12F"],
  "D6-R-51":["共享會議室","room","總部園區 D棟 6F"],"D6-R-52":["討論室","room","總部園區 D棟 6F"],"D6-P-51":["電話亭","booth","總部園區 D棟 6F"],
  "E1-R-61":["交誼廳","room","總部園區 E棟 1F"],"E1-R-62":["多功能教室","room","總部園區 E棟 1F"],
  "F1-R-71":["研究小間 1","room","總部園區 F棟 1F"],"F1-R-72":["研究小間 2","room","總部園區 F棟 1F"],"F1-R-73":["團體討論室","room","總部園區 F棟 1F"],
  "G1-R-81":["多功能大廳","room","總部園區 G棟 1F"],"G1-R-82":["貴賓室","room","總部園區 G棟 1F"],
  "S1-R-91":["研習教室","room","南部分館 1F"],"S1-R-92":["討論室 1","room","南部分館 1F"],"S1-R-93":["討論室 2","room","南部分館 1F"],"S1-P-91":["專注艙","booth","南部分館 1F"]};

function seed(){
  var d={ver:2,day:TODAY,rev:0,gen:Math.random().toString(36).slice(2,10),seq:100,ctype:"corp",flags:{},
    rules:{early:10,grace:{seat:15,room:10,booth:10},idle:15,co2:1000,pts:3,win:30,ban:30,
      maxH:{seat:240,room:180,booth:60},dayH:480,active:3,ahead:14,ext:15,extWin:15,lateX:30,cutDelay:5,
      power:true,cut:true,ghost:true,hist:[]},
    sites:{"總部園區":{open:480,close:1200,off:[],closed:[{date:addDays(TODAY,13),note:"元旦補假（示意）"}],ex:[{date:addDays(TODAY,3),open:480,close:720,note:"消防安全檢查，下午不開放"}]},
           "東區據點":{open:540,close:1080,off:[0],closed:[{date:addDays(TODAY,13),note:"元旦補假（示意）"}],ex:[]},
           "南部分館":{open:510,close:1260,off:[1],closed:[],ex:[]}},
    spaces:{"5F-P-12":{st:"maint",note:"隔音門更換",until:addDays(TODAY,2),by:"王建成",at:stamp(TODAY,540)}},
    blocks:[{id:"K1",sid:"R-01",date:addDays(TODAY,2),s:780,e:900,reason:"董事會（行政保留）",by:"王建成",at:stamp(TODAY,545)}],
    users:{},apps:[],codes:[],appeals:[],vio:[],bans:[],bk:[],notis:[],news:[],reqs:[],cards:[],audit:[]};
  var P=[["u1","陳怡君","營運處","yichun.chen","0912345678","8812"],["u2","林志豪","研發一部","chihhao.lin","0922111333","5531"],["u3","黃雅婷","人資處","yating.huang","0933222444","7720"],
    ["u4","張家瑋","財務處","chiawei.chang","0955333555","1904"],["u5","李佩珊","行銷部","peishan.lee","0966444666","3388"],["u6","吳承翰","研發二部","chenghan.wu","0977555777","6642"],
    ["u7","劉思妤","法務室","szuyu.liu","","2219"],["u8","蔡宗翰","資訊處","tsunghan.tsai","0988666888","9051"],["u9","許雅雯","業務一部","yawen.hsu","0910777999",""],["u10","林佳穎","人資處","chiaying.lin","0921888000","4467"]];
  P.forEach(function(p,i){d.users[p[0]]={id:p[0],name:p[1],unit:p[2],email:p[3]+"@example.com",phone:p[4],card:p[5],role:"一般使用者",via:i===9?"管理員匯入":"單一登入",status:"active",created:addDays(TODAY,-200+i*9),agreed:"2026/09/01",nset:null}});
  d.cards=P.filter(function(p){return p[5]}).map(function(p){return {u:p[0],no:p[5],st:"active",at:stamp(addDays(TODAY,-150),600),by:"名冊匯入"}});
  d.cards.push({u:"u3",no:"0417",st:"lost",at:stamp(addDays(TODAY,-40),620),by:"本人掛失"});
  d.codes=[{code:"SM2026AB",unit:"人資處",n:20,used:7,exp:addDays(TODAY,30),by:"王建成",at:stamp(addDays(TODAY,-10),600)},{code:"SM2026CD",unit:"研發一部",n:15,used:15,exp:addDays(TODAY,-2),by:"王建成",at:stamp(addDays(TODAY,-40),600)}];
  d.apps=[{id:"A1",name:"陳大文",type:"一般民眾",org:"",email:"dawen.chen@example.com",phone:"0955666777",file:"身分證明.pdf",at:stamp(addDays(TODAY,-1),930),st:"pending"},
          {id:"A2",name:"林小美",type:"學生",org:"某某大學",email:"hsiaomei.lin@example.com",phone:"0933777888",file:"學生證.jpg",at:stamp(TODAY,560),st:"pending"},
          {id:"A3",name:"王志明",type:"合作單位",org:"某某科技",email:"chihming.wang@example.com",phone:"0911222333",file:"",at:stamp(addDays(TODAY,-5),700),st:"rej",reason:"未附合作證明，請補件後重新申請",by:"王建成",at2:stamp(addDays(TODAY,-4),600)}];
  /* violations: rolling window, ban resets the count */
  var dom=new Date().getDate(),missOff=dom>3?2:dom>1?1:0;
  function V(u,off,sid,s,e,extra){var id="V"+(++d.seq),dt=addDays(TODAY,-off),sp=SPACES[sid];var v={vid:id,u:u,date:dt,id:sid,sname:sp[0],where:sp[2],s:s,e:e,no:"SM"+dt.replace(/-/g,"").slice(2)+"-"+(800+d.seq),why:"開始後 "+d.rules.grace[sp[1]]+" 分鐘內未報到，自動釋出",rule:"R-01",st:"有效",appeal:"",at:stamp(dt,s+d.rules.grace[sp[1]])};
    for(var k in extra)v[k]=extra[k];d.vio.push(v);return v}
  V("u1",missOff,"C-04",570,660,{no:"SM"+addDays(TODAY,-missOff).replace(/-/g,"").slice(2)+"-905"});
  var a2=V("u2",4,"R-02",600,660);V("u2",12,"5F-R-13",840,900);a2.st="申訴中";a2.appeal="當天 9:55 就到了，但 3F 討論室讀卡機一直沒反應，只好先進去開會。";
  d.appeals.push({id:"AP1",u:"u2",vid:a2.vid,text:a2.appeal,at:stamp(addDays(TODAY,-3),610),st:"pending"});
  var b1=V("u5",9,"A-03",540,720),b2=V("u5",5,"5F-R-12",600,660),b3=V("u5",1,"P-01",660,690);
  d.bans.push({id:"BN1",u:"u5",at:b3.at,from:addDays(TODAY,-1),to:addDays(TODAY,-1+d.rules.ban),st:"active",vids:[b1.vid,b2.vid,b3.vid],by:"系統（R-07）",reason:"近 "+d.rules.win+" 天違規達 "+d.rules.pts+" 次"});
  V("u8",6,"E2-R-22",600,690);V("u6",20,"B-02",600,720);
  d.news=[{id:"N1",date:addDays(TODAY,-4),cat:"館別公告",title:"總部園區 5F 電話亭 B 暫停使用",body:"更換隔音門，"+addDays(TODAY,2).slice(5).replace("-","/")+" 前暫停預約。已預約者已另行通知。",site:"總部園區",by:"王建成",at:stamp(addDays(TODAY,-4),600)},
    {id:"N2",date:addDays(TODAY,-6),cat:"館別公告",title:"東區據點 2F 開放預約",body:"多功能室、討論室與 12 個座位即日起開放預約。",site:"東區據點",by:"王建成",at:stamp(addDays(TODAY,-6),540)},
    {id:"N3",date:addDays(TODAY,-14),cat:"系統公告",title:"規則更新：違規改採近 30 天滾動計算",body:"自本日起，違規次數改以近 30 天計算；停權生效時點數歸零，期滿自動恢復。",site:"全部",by:"系統管理員",at:stamp(addDays(TODAY,-14),540)}];
  d.reqs=[{id:"Q1",u:"u4",kind:"export",at:stamp(addDays(TODAY,-2),640),st:"pending",due:addDays(TODAY,13)}];
  /* v11: 30 days of history for other members, so reports and AI insights have something to read. Past dates only. */
  (function(){var K=Object.keys(SPACES),U=["u2","u3","u4","u5","u6","u7","u8","u9","u10"],seq=0,rnd=function(n){seq=(seq*1103515245+12345+n)%2147483648;return seq};
    var T=["週會","客戶會議","面試","專案討論","1:1","教育訓練",""],PK={9:.35,10:.85,11:.8,12:.3,13:.45,14:.85,15:.8,16:.6,17:.35,18:.15};
    for(var off=30;off>=1;off--){var dt=addDays(TODAY,-off),wd=new Date(dt+"T00:00").getDay();if(wd===0||wd===6)continue;
      K.forEach(function(sid,ki){var sp=SPACES[sid],t=sp[1],m=540;
        while(m<1140){var h=m/60|0,pr=t==="room"?PK[h]:t==="seat"?.3:.12,len=t==="booth"?30:t==="room"?60+30*(rnd(ki+m)%2):120+60*(rnd(ki+m+1)%2);
          if(rnd(ki*31+m+off*7)%100<pr*100*(t==="room"?0.9:1)&&m+len<=1170&&!d.bk.some(function(b){return b.id===sid&&b.date===dt&&b.s<m+len&&m<b.e})){
            var r=rnd(ki+m+off)%100,st=r<8?"cancel":"done";
            d.bk.push({no:"SM"+dt.replace(/-/g,"").slice(2)+"-"+(1000+d.bk.length),u:U[rnd(ki+m)%U.length],id:sid,date:dt,s:m,e:m+len,st:st,title:t==="room"?T[rnd(m)%T.length]:"",people:t==="room"?2+rnd(ki)%6:1,att:[],equip:[],note:"",grp:null,type:t,g:d.rules.grace[t],at:stamp(addDays(dt,-1),600)});m+=len}else m+=30}})}
    d.vio.forEach(function(v){if(v.u!=="u1"&&!d.bk.some(function(b){return b.no===v.no}))d.bk.push({no:v.no,u:v.u,id:v.id,date:v.date,s:v.s,e:v.e,st:"miss",title:"",people:1,att:[],equip:[],note:"",grp:null,type:SPACES[v.id][1],g:d.rules.grace[SPACES[v.id][1]],at:stamp(addDays(v.date,-1),600)})});
    d.notis.push({id:"M9001",u:"u7",to:"",ev:"remind",title:"預約即將開始",body:"5F 電話亭 A 10:00 開始，請準時報到。",ref:{},t:stamp(addDays(TODAY,-1),590),read:true,dl:[["inapp","ok",""],["sms","fail","沒有手機號碼"]],quiet:false,by:"系統"});
    d.notis.push({id:"M9002",u:"u7",to:"",ev:"change",title:"預約已取消",body:"3F 討論室 14:00 的預約已取消。",ref:{},t:stamp(addDays(TODAY,-2),700),read:true,dl:[["inapp","ok",""],["sms","fail","沒有手機號碼"]],quiet:false,by:"系統"});
  })();
  /* v12: tenants (館別), identity groups and space-access policies */
  d.sitesJoin={"總部園區":{how:"單一登入",code:""},"東區據點":{how:"邀請碼",code:"EAST2027"},"南部分館":{how:"邀請碼",code:"SOUTH2027"}};
  Object.keys(d.users).forEach(function(u){d.users[u].sites=["總部園區","東區據點"]});
  d.users.u11={id:"u11",name:"陳柏宇",unit:"外部顧問（合作廠商）",email:"poyu.chen@partner.example.com",phone:"0933000111",card:"",role:"一般使用者",via:"邀請碼",status:"active",created:addDays(TODAY,-10),agreed:"2026/12/09",nset:null,sites:["總部園區"]};
  d.groups=[{id:"staff",n:"全體員工",auto:true,note:"單一登入的員工自動加入"},{id:"mgr",n:"主管"},{id:"rd",n:"研發部門"},{id:"ext",n:"外部合作夥伴",note:"不屬於全體員工；權限有期限"}];
  d.members=[{u:"u4",g:"mgr",until:""},{u:"u10",g:"mgr",until:""},{u:"u2",g:"rd",until:""},{u:"u6",g:"rd",until:addDays(TODAY,5)},{u:"u11",g:"ext",until:addDays(TODAY,20)}];
  d.policies=[
    {id:"PL1",n:"3F 大會議室（董事會用）",m:{ids:["R-01"]},lv:{mgr:"book",staff:"approve",rd:"approve",ext:"hidden"}},
    {id:"PL2",n:"總部 5F 研發樓層",m:{where:"總部園區 A棟 5F"},lv:{rd:"book",mgr:"book",staff:"view",ext:"hidden"}},
    {id:"PL3",n:"電話亭與專注艙",m:{type:"booth"},lv:{staff:"book",mgr:"book",rd:"book",ext:"hidden"}},
    {id:"PL4",n:"開放座位",m:{type:"seat"},lv:{staff:"book",mgr:"book",rd:"book",ext:"book"}},
    {id:"PL9",n:"其他空間（預設）",m:{},lv:{staff:"book",mgr:"book",rd:"book",ext:"hidden"}}];
  return d;
}

var listeners=[],last="";
var SM={d:null,TODAY:TODAY,addDays:addDays,hm:hm,iso:iso,h32:h32,stamp:stamp,CHN:CHN,RT:RT,SITE:SITE,EVK:EVK,TYPE_N:TYPE_N,ROLES:ROLES,SPACES:SPACES,
  load:function(){var raw=null;try{raw=localStorage.getItem(KEY)}catch(e){}
    var d=null;try{d=raw&&JSON.parse(raw)}catch(e){}
    if(!d||d.ver!==2||d.day!==TODAY){d=seed();SM.d=d;SM.save(true)}else{SM.d=d;last=raw}return d},
  save:function(force){var s=JSON.stringify(SM.d);if(!force&&s===last)return false;SM.d.rev++;s=JSON.stringify(SM.d);last=s;try{localStorage.setItem(KEY,s)}catch(e){}return true},
  reset:function(){SM.d=seed();SM.save(true);listeners.forEach(function(f){f("reset")})},
  on:function(f){listeners.push(f)},
  id:function(p){return (p||"X")+(++SM.d.seq)},
  uname:function(u){var x=SM.d.users[u];return x?x.name:"—"},
  space:function(sid){var s=SPACES[sid];return s?{id:sid,name:s[0],type:s[1],where:s[2]}:{id:sid,name:sid,type:"seat",where:""}},
  can:function(role,p){var x=PERM[role];return x==="*"||(x&&x.indexOf(p)>=0)},

  /* rules */
  grace:function(type,sid){var o=sid&&SM.d.spaces[sid];return o&&o.grace!=null?o.grace:SM.d.rules.grace[type||"room"]},
  maxH:function(type){return SM.d.rules.maxH[type||"room"]},
  setRule:function(path,v,by){var r=SM.d.rules,p=path.split("."),o=r;for(var i=0;i<p.length-1;i++)o=o[p[i]];var old=o[p[p.length-1]];if(old===v)return false;o[p[p.length-1]]=v;
    r.hist.unshift({at:new Date().toISOString(),k:path,old:old,v:v,by:by||"—"});
    /* 新值只套用在變更後才開始的預約；已開始的不追溯 */
    if(p[0]==="grace"){var nm=nowMin(),n=0;SM.d.bk.forEach(function(b){if(b.st==="wait"&&(b.date>TODAY||(b.date===TODAY&&b.s>nm))){b.g=SM.grace(b.type,b.id);n++}});return n}
    return true},

  /* site hours & space state */
  siteOf:function(sid){var s=SPACES[sid];return s?s[2].split(" ")[0]:(String(sid).indexOf("E2-")===0?"東區據點":String(sid).indexOf("S1-")===0?"南部分館":"總部園區")},
  hours:function(site,date){var S=SM.d.sites[site];if(!S)return {open:480,close:1200};var r={open:S.open,close:S.close,closed:false,note:""};
    var dw=new Date(date+"T00:00").getDay();if(S.off.indexOf(dw)>=0){r.closed=true;r.note="每週"+"日一二三四五六"[dw]+"休館"}
    S.closed.forEach(function(c){if(c.date===date){r.closed=true;r.note=c.note||"休館"}});
    S.ex.forEach(function(x){if(x.date===date){r.open=x.open;r.close=x.close;r.note=x.note||"開放時間調整";r.ex=true}});return r},
  spaceState:function(sid,date){var o=SM.d.spaces[sid];if(!o||!o.st)return null;if(o.until&&date&&date>o.until)return null;return o},
  blocksOf:function(sid,date){return SM.d.blocks.filter(function(b){return b.sid===sid&&b.date===date})},
  /* closed intervals for one space and day, in minutes, within [a,b] */
  closures:function(sid,date,a,b){var h=SM.hours(SM.siteOf(sid),date),out=[];
    if(h.closed||SM.spaceState(sid,date))return [[a,b,h.closed?h.note:("維修中："+SM.spaceState(sid,date).note)]];
    if(h.open>a)out.push([a,h.open,"開放前"]);if(h.close<b)out.push([h.close,b,"開放後"]);
    SM.blocksOf(sid,date).forEach(function(k){out.push([k.s,k.e,k.reason])});return out},

  /* violations and bans */
  lastBan:function(u){var l=SM.d.bans.filter(function(b){return b.u===u}).sort(function(x,y){return x.at<y.at?1:-1});return l[0]||null},
  ban:function(u){var b=SM.lastBan(u);if(!b||b.st!=="active")return null;if(b.to<TODAY){b.st="ended";return null}return b},
  counted:function(u){var r=SM.d.rules,from=addDays(TODAY,-r.win+1),lb=SM.lastBan(u);
    return SM.d.vio.filter(function(v){return v.u===u&&v.st!=="已撤銷"&&v.date>=from&&(!lb||v.at>lb.at)})},
  points:function(u){return SM.counted(u).length},
  addVio:function(v){v.vid=v.vid||SM.id("V");v.at=v.at||new Date().toISOString();v.st="有效";v.appeal="";SM.d.vio.unshift(v);
    var r=SM.d.rules,n=SM.points(v.u),res={n:n,ban:null,cancelled:[]};
    SM.audit("違規與處分","未報到自動釋出，記違規 1 次",SM.uname(v.u),v.sname||v.id,"R-01","系統");
    if(n>=r.pts&&!SM.ban(v.u)){var b={id:SM.id("BN"),u:v.u,at:new Date().toISOString(),from:TODAY,to:addDays(TODAY,r.ban),st:"active",vids:SM.counted(v.u).map(function(x){return x.vid}),by:"系統（R-07）",reason:"近 "+r.win+" 天違規達 "+r.pts+" 次"};
      SM.d.bans.push(b);res.ban=b;
      SM.d.bk.forEach(function(x){if(x.u===v.u&&x.st==="wait"&&x.no!==v.no&&x.date>=TODAY){x.st="cancel";x.cby="system";x.why="停權";res.cancelled.push(x)}});
      SM.audit("違規與處分","停權 "+r.ban+" 天，取消未開始預約 "+res.cancelled.length+" 筆",SM.uname(v.u),"—","R-07","系統")}
    return res},
  revokeVio:function(vid,by,reason){var v=SM.d.vio.filter(function(x){return x.vid===vid})[0];if(!v)return null;v.st="已撤銷";v.revBy=by;v.revWhy=reason;
    SM.audit("違規與處分","撤銷違規記點："+reason,SM.uname(v.u),v.sname||v.id,"R-07",by);
    var b=SM.ban(v.u),lifted=false;if(b&&b.vids.indexOf(vid)>=0){SM.liftBan(v.u,by,"撤銷構成停權的違規："+reason,true);lifted=true}return {v:v,lifted:lifted}},
  liftBan:function(u,by,reason,quiet){var b=SM.ban(u);if(!b)return false;b.st="lifted";b.liftAt=new Date().toISOString();b.liftBy=by;b.liftWhy=reason;
    if(!quiet)SM.audit("違規與處分","解除停權：結束本次停權並將點數歸零。原因："+reason,SM.uname(u),"—","R-07",by);return true},

  /* notifications with delivery results */
  nset:function(u){var x=SM.d.users[u],t=SM.d.ctype;if(x&&x.nset&&x.nset.site===t)return x.nset;var ch=SITE[t].ch,m={};
    for(var k in EVK){m[k]={};ch.forEach(function(c){m[k][c]=c==="inapp"||(c==="email"&&(EVK[k][2]||k==="book"))||(RT.indexOf(c)>=0&&c!=="sms"&&["remind","release","endsoon","idle","vio","admin"].indexOf(k)>=0)})}
    var s={site:t,m:m,quiet:true,privacy:true};if(x)x.nset=s;return s},
  locked:function(k,c){return c==="inapp"||(c==="email"&&EVK[k][2])},
  notify:function(u,ev,title,body,ref,opt){opt=opt||{};var x=u&&SM.d.users[u],s=x?SM.nset(u):null,ch=SITE[SM.d.ctype].ch,
    sent=x?ch.filter(function(c){return s.m[ev]&&s.m[ev][c]||SM.locked(ev,c)}):["email"],
    t=opt.t||new Date().toISOString(),hr=new Date(t).getHours(),quiet=!!(s&&s.quiet&&(hr>=22||hr<7)&&!EVK[ev][2]);
    var id=SM.id("M"),dl=sent.map(function(c){var st="ok",err="";
      if(c==="email"&&!(x?x.email:opt.to)){st="fail";err="沒有 Email"}
      else if(c==="sms"&&!(x&&x.phone)){st="fail";err="沒有手機號碼"}
      else if(c!=="inapp"&&h32(id+c)%9===0){st="fail";err=c==="email"?"信箱退信":c==="sms"?"電信商逾時":"推送失敗"}
      else if(quiet&&RT.indexOf(c)>=0)st="held";return [c,st,err]});
    var n={id:id,u:u||null,to:opt.to||"",ev:ev,title:title,body:body,ref:ref||{},t:t,read:!!opt.read,dl:dl,quiet:quiet,by:opt.by||"系統"};
    SM.d.notis.unshift(n);if(SM.d.notis.length>400)SM.d.notis.length=400;return n},
  audit:function(cat,ev,who,where,rule,op,src){SM.d.audit.unshift({at:new Date().toISOString(),cat:cat,ev:ev,who:who||"—",where:where||"—",rule:rule||"—",op:op||"系統",src:src||SM.src||""});if(SM.d.audit.length>500)SM.d.audit.length=500},

  /* applications and appeals (reviewed in the console; the booking demo panel can also approve) */
  approveApp:function(id,by){var a=SM.d.apps.filter(function(x){return x.id===id})[0];if(!a||a.st!=="pending")return null;
    var uid=SM.id("u");SM.d.users[uid]={id:uid,name:a.name,unit:a.type+(a.org?" · "+a.org:""),email:a.email,phone:a.phone,card:"",role:"一般使用者",via:"審核制申請",status:"active",created:TODAY,agreed:TODAY.replace(/-/g,"/"),nset:null};
    a.st="ok";a.uid=uid;a.by=by;a.at2=new Date().toISOString();
    SM.notify(uid,"acct","申請已核准","你的 SpaceMe 帳號已開通，可用 "+a.email+" 或手機登入。",{tab:"acct"},{by:by});
    SM.audit("帳號","核准審核制申請",a.name,"—","—",by);return uid},
  rejectApp:function(id,by,reason){var a=SM.d.apps.filter(function(x){return x.id===id})[0];if(!a||a.st!=="pending")return null;a.st="rej";a.reason=reason;a.by=by;a.at2=new Date().toISOString();
    SM.notify(null,"acct","申請未通過","你的 SpaceMe 申請未通過。原因："+reason,{},{to:a.email,by:by});SM.audit("帳號","退回審核制申請："+reason,a.name,"—","—",by);return a},
  resolveAppeal:function(id,ok,reply,by){var p=SM.d.appeals.filter(function(x){return x.id===id})[0];if(!p||p.st!=="pending")return null;
    var v=SM.d.vio.filter(function(x){return x.vid===p.vid})[0];p.st=ok?"ok":"rej";p.reply=reply;p.by=by;p.at2=new Date().toISOString();var lifted=false;
    if(v){v.reply=reply;if(ok){var r=SM.revokeVio(v.vid,by,"申訴成立："+reply);lifted=r&&r.lifted}else{v.st="有效";SM.audit("違規與處分","駁回申訴："+reply,SM.uname(p.u),v.sname||v.id,"R-01",by)}}
    var n=SM.points(p.u),rl=SM.d.rules;
    SM.notify(p.u,"vio",ok?"申訴通過，已撤銷記點":"申訴未通過",(v?(v.date.slice(5).replace("-","/")+" "+(v.sname||v.id)+" 的違規"):"違規")+(ok?"已撤銷。":"維持記點。")+"說明："+reply+"。近 "+rl.win+" 天違規 "+n+" / "+rl.pts+(lifted?"，停權已一併解除。":"。"),{tab:"vio"},{by:by});
    return {p:p,lifted:lifted}},

  /* bookings */
  findBk:function(no){return SM.d.bk.filter(function(b){return b.no===no})[0]},
  cancelBk:function(no,by,reason,kind){var b=SM.findBk(no);if(!b||(b.st!=="wait"&&b.st!=="in"))return null;b.st="cancel";b.cby=kind||"admin";b.why=reason;b.cAt=new Date().toISOString();
    var sp=SM.space(b.id);SM.audit("預約異動","管理員取消預約："+reason,SM.uname(b.u),sp.name+" "+b.date.slice(5)+" "+hm(b.s),"—",by);
    SM.notify(b.u,"admin","管理員已取消你的預約",b.date.slice(5).replace("-","/")+" "+hm(b.s)+"–"+hm(b.e)+" "+sp.name+"（"+b.no+"）已由管理員取消。原因："+reason+"。不記違規。",{no:b.no},{by:by});return b},
  overlapping:function(sid,date,s,e,until){return SM.d.bk.filter(function(b){return b.id===sid&&(b.st==="wait")&&(until?(b.date>=date&&b.date<=until):(b.date===date&&b.s<e&&b.e>s))})}
};
window.SM=SM;
SM.load();

/* v12: space access — tenant membership first, then identity groups × policies. Levels: book > approve > view > hidden */
var LV=["hidden","view","approve","book"],LVN={book:"可預約",approve:"需審核",view:"僅可查看",hidden:"不顯示"};
SM.LVN=LVN;SM.LV=LV;
SM.groupsOf=function(u){var x=SM.d.users[u];if(!x)return [];var g=SM.d.members.filter(function(m){return m.u===u&&(!m.until||m.until>=TODAY)}).map(function(m){return m.g});
  if(g.indexOf("ext")<0)g.unshift("staff");return g};
SM.policyOf=function(sp){var P=SM.d.policies;for(var i=0;i<P.length;i++){var m=P[i].m;
  if(m.ids&&m.ids.indexOf(sp.id)<0)continue;if(m.where&&sp.where!==m.where)continue;if(m.type&&sp.type!==m.type)continue;if(m.site&&String(sp.where).indexOf(m.site)!==0)continue;return P[i]}return null};
SM.perm=function(u,sp){if(typeof sp==="string")sp=SM.space(sp);var x=SM.d.users[u];if(!x)return {lv:"hidden",why:"未登入"};
  var site=String(sp.where||"").split(" ")[0];if(x.sites&&site&&x.sites.indexOf(site)<0)return {lv:"hidden",why:"尚未加入「"+site+"」館別",join:site};
  var p=SM.policyOf(sp);if(!p)return {lv:"book",why:""};var gs=SM.groupsOf(u),best="hidden",bg="";
  gs.forEach(function(g){var l=p.lv[g]||"hidden";if(LV.indexOf(l)>LV.indexOf(best)){best=l;bg=g}});
  var gn=function(id){var g=SM.d.groups.filter(function(y){return y.id===id})[0];return g?g.n:id};
  return {lv:best,policy:p,group:bg,why:best==="book"?"":best==="approve"?"「"+p.n+"」需管理員審核（"+gn(bg)+"）":best==="view"?"「"+p.n+"」僅開放"+Object.keys(p.lv).filter(function(k){return p.lv[k]==="book"}).map(gn).join("、")+"預約":"沒有權限"}};
SM.joinSite=function(u,code){var x=SM.d.users[u];code=String(code||"").trim().toUpperCase();var hit=null;Object.keys(SM.d.sitesJoin).forEach(function(k){if(SM.d.sitesJoin[k].code&&SM.d.sitesJoin[k].code===code)hit=k});
  if(!hit)return {err:"邀請碼不正確或已過期"};if(x.sites.indexOf(hit)>=0)return {err:"你已經加入「"+hit+"」"};x.sites.push(hit);
  SM.audit("帳號與權限","以邀請碼加入館別「"+hit+"」",x.name,hit,"—",x.name,"SpaceMe App");return {site:hit}};
SM.setPolicyLv=function(pid,g,lv,by,keep){var p=SM.d.policies.filter(function(y){return y.id===pid})[0];if(!p)return null;var old=p.lv[g]||"hidden";if(old===lv)return {n:0};p.lv[g]=lv;
  var hit=[];SM.d.bk.forEach(function(b){if((b.st==="wait"||b.st==="pend")&&b.date>=TODAY&&SM.policyOf(SM.space(b.id))===p&&SM.groupsOf(b.u).indexOf(g)>=0){var pm=SM.perm(b.u,b.id);if(LV.indexOf(pm.lv)<LV.indexOf("approve"))hit.push(b)}});
  hit.forEach(function(b){var sp=SM.space(b.id);if(keep){SM.notify(b.u,"admin","空間權限已調整",sp.name+" 的權限已變更；你 "+b.date.slice(5).replace("-","/")+" "+hm(b.s)+" 的預約保留，之後無法再預約。",{no:b.no},{by:by})}else{b.st="cancel";b.cby="admin";b.why="權限調整";SM.notify(b.u,"admin","管理員已取消你的預約",b.date.slice(5).replace("-","/")+" "+hm(b.s)+" "+sp.name+" 因空間權限調整已取消，不記違規。",{no:b.no},{by:by})}});
  SM.audit("帳號與權限","權限變更：「"+p.n+"」"+g+" 由 "+LVN[old]+" 改為 "+LVN[lv]+"；影響未來預約 "+hit.length+" 筆（"+(keep?"保留並通知":"取消並通知")+"）","—",p.n,"R-10",by);return {n:hit.length}};
SM.approveBk=function(no,ok,by,reason){var b=SM.findBk(no);if(!b||b.st!=="pend")return null;var sp=SM.space(b.id);
  if(ok){var clash=SM.d.bk.filter(function(x){return x!==b&&x.id===b.id&&x.date===b.date&&(x.st==="wait"||x.st==="in")&&x.s<b.e&&b.s<x.e});if(clash.length)return {err:"同時段已有其他預約，請駁回"};b.st="wait"}else{b.st="cancel";b.cby="admin";b.why=reason}
  SM.audit("預約異動",(ok?"核准":"駁回")+"需審核的預約"+(reason?"："+reason:""),SM.uname(b.u),sp.name+" "+b.date.slice(5)+" "+hm(b.s),"R-10",by);
  SM.notify(b.u,ok?"book":"admin",ok?"預約申請已核准":"預約申請未核准",b.date.slice(5).replace("-","/")+" "+hm(b.s)+"–"+hm(b.e)+" "+sp.name+(ok?" 已核准，請準時報到。":" 未核准。原因："+reason+"。"),{no:b.no},{by:by});return {b:b}};
SM.expirePend=function(){var nm=nowMin(),n=0;SM.d.bk.forEach(function(b){if(b.st==="pend"&&(b.date<TODAY||(b.date===TODAY&&b.s<=nm))){b.st="cancel";b.cby="system";b.why="審核逾時";n++;SM.notify(b.u,"admin","預約申請已逾時","「"+SM.space(b.id).name+"」在開始前未完成審核，已自動取消，不記違規。",{no:b.no},{})}});return n};
(function(){var d=SM.d;if(!d.policies){var s=seed();["sitesJoin","groups","members","policies"].forEach(function(k){d[k]=s[k]});Object.keys(d.users).forEach(function(u){d.users[u].sites=s.users[u]?s.users[u].sites:["總部園區"]});d.users.u11=s.users.u11;SM.save(true)}})();

window.addEventListener("storage",function(e){if(e.key!==KEY||!e.newValue)return;var inc;try{inc=JSON.parse(e.newValue)}catch(x){return}
  if(SM.d&&inc.gen===SM.d.gen&&inc.rev<=SM.d.rev)return;   /* stale write that arrived late */
  SM.d=inc;last=e.newValue;listeners.forEach(function(f){f("remote")})});
})();
