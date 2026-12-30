/* ---- Portals: all data comes from the server API ---- */
var S={user:null,me:null,ready:false,tab:{},cls:null,date:new Date().toLocaleDateString("en-CA"),data:null};
function $(i){return document.getElementById(i)}
function esc(s){return String(s==null?"":s).replace(/[&<>"]/g,function(c){return{"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}
function tb(h,r){return"<table><tr>"+h.map(function(x){return"<th>"+x+"</th>"}).join("")+"</tr>"+r.map(function(q){return"<tr>"+q.map(function(x){return"<td>"+x+"</td>"}).join("")+"</tr>"}).join("")+"</table>"}
function msgs(a){return a.length?a.map(function(m){return'<div class="msg"><b>'+esc(m[0])+":</b> "+esc(m[1])+"</div>"}).join(""):"<p>Nothing yet.</p>"}
async function api(url,method,body){
  var r=await fetch(url,{method:method||"GET",headers:body?{"Content-Type":"application/json"}:{},body:body&&JSON.stringify(body)});
  var j=await r.json().catch(function(){return{}});
  if(!r.ok){if(r.status===401&&S.user){setUser(null);location.hash="#home"}throw new Error(j.error||"Request failed")}
  return j;
}
function setUser(me){S.me=me;S.user=me?me.role:null;S.data=null;S.tab={};S.cls=null}
function logout(){api("/api/logout","POST").then(function(){setUser(null);if(location.hash==="#home")route();else location.hash="#home"}).catch(function(e){alert(e.message)})}
function login(role){
  var R=role==="student"?"Student":"Teacher";
  $("v-"+role+"-login").innerHTML='<div class="login"><a class="back" href="#home">Back to home</a><h1>'+R+' login</h1><form id="f-'+role+'"><label for="u-'+role+'">Username</label><input id="u-'+role+'" autocomplete="username" required><label for="p-'+role+'">Password</label><input id="p-'+role+'" type="password" autocomplete="current-password" required><p id="e-'+role+'" class="bad" role="alert"></p><button>Log in</button></form></div>';
  $("f-"+role).onsubmit=function(ev){ev.preventDefault();
    api("/api/login","POST",{role:role,username:$("u-"+role).value,password:$("p-"+role).value})
      .then(function(me){setUser(me);location.hash="#"+role+"-portal"})
      .catch(function(e){$("e-"+role).textContent=e.message});
  };
}
window.guard=function(h){
  if(!S.ready)return h; // wait until we know who is logged in
  var m=h.match(/^(student|teacher)-portal$/);
  if(m&&S.user!==m[1])return m[1]+"-login";
  var l=h.match(/^(student|teacher)-login$/);
  if(l&&S.user===l[1])return l[1]+"-portal";
  return h;
};
window.afterRoute=function(h){
  if(!S.ready)return;
  var m=h.match(/^(student|teacher)-(login|portal)$/);
  if(m){if(m[2]==="login")login(m[1]);else load(m[1])}
  acct();
};
// Fetch fresh data for a portal, then draw it
async function load(role){
  try{
    var r=await Promise.all([api(role==="teacher"?"/api/teacher?date="+S.date:"/api/student"),api("/api/schedule")]);
    if(S.user!==role)return;
    S.data=r[0];S.data.schedule=r[1];draw(role);
  }catch(e){$("v-"+role+"-portal").textContent=e.message}
}
// Send a change to the server, then reload what is on screen
function send(url,method,body){api(url,method,body).then(function(){load(S.user)}).catch(function(e){alert(e.message);load(S.user)})}
function each(sel,fn){[].forEach.call(document.querySelectorAll(sel),fn)}
function shell(role,names,body,wire){
  var t=S.tab[role]||names[0],me=S.me;
  $("v-"+role+"-portal").innerHTML='<div class="portal"><aside class="panel me"><div class="av" role="img" aria-label="Photo placeholder">'+esc(me.name.charAt(0))+'</div><h2>'+esc(me.name)+'</h2><p>'+me.info.map(esc).join("<br>")+'</p><button class="alt" id="out">Log out</button></aside><section><div class="tabs">'+names.map(function(n){return'<button aria-pressed="'+(n===t)+'" data-t="'+n+'">'+n+"</button>"}).join("")+'</div><div class="panel">'+body(t)+"</div></section></div>";
  $("out").onclick=logout;
  each("#v-"+role+"-portal .tabs button",function(b){b.onclick=function(){S.tab[role]=b.dataset.t;load(role)}});
  wire(t);
}
function draw(role){(role==="teacher"?teacher:student)(S.data)}
var DAYS=["Mon","Tue","Wed","Thu","Fri","Sat","Sun"],PERIODS=[["1st class","8:00-9:40"],["2nd class","10:10-11:50"],["3rd class","13:30-15:10"],["4th class","15:40-17:20"],["5th class","18:30-20:10"]];
/* One schedule entry = {d:day 0-6 (0=Mon, 6=Sun), p:period 0-4, c:course, r:room, b:building, t:teacher name (student view) or class group (teacher view)} */
function grid(items){
  var m={};items.forEach(function(x){m[x.d+"-"+x.p]=x});
  return'<table class="grid"><tr><th>Time</th>'+DAYS.map(function(d){return"<th>"+d+"</th>"}).join("")+"</tr>"+PERIODS.map(function(p,i){return"<tr><th>"+p[0]+"<br>"+p[1]+"</th>"+DAYS.map(function(_,j){var x=m[j+"-"+i];return x?'<td class="full"><b>'+esc(x.c)+"</b><br>"+esc(x.t)+"<br>"+esc(x.r)+", "+esc(x.b)+"</td>":"<td></td>"}).join("")+"</tr>"}).join("")+"</table>"}
function teacher(D){
  var cl=D.classes,c=cl.find(function(x){return x.code===S.cls})||cl[0];
  function opts(all){return(all?'<option value="all">All my classes</option>':"")+cl.map(function(x){return'<option value="'+esc(x.code)+'"'+(x===c?" selected":"")+">"+esc(x.code+" · "+x.name)+"</option>"}).join("")}
  shell("teacher",["Schedule","Classes","Messages","Notify students","Reports"],function(t){
    if(t==="Schedule")return grid(D.schedule);
    if(t==="Classes")return c?'<label for="cls">Class</label><select id="cls">'+opts()+'</select><label for="day">Date</label><input id="day" type="date" value="'+S.date+'">'+tb(["Student","Present","Exam grade"],c.students.map(function(s){return[esc(s.name),'<input type="checkbox" data-a="'+s.id+'" aria-label="Present"'+(s.present?" checked":"")+">",'<input type="number" min="0" max="100" data-g="'+s.id+'" aria-label="Grade" value="'+esc(s.grade)+'">']}))+'<p class="note">Tick or untick a box to record that student for this date.</p>':"<p>No classes yet.</p>";
    if(t==="Messages")return"<h3>Chat with other teachers</h3>"+msgs(D.chat)+'<label for="cm">Message</label><input id="cm"><p><button id="cs">Send</button></p>';
    if(t==="Notify students")return'<label for="ns">Send to</label><select id="ns">'+opts(1)+'</select><label for="nt">Notice</label><textarea id="nt" rows="4"></textarea><p><button id="nb">Send notice</button></p><h3>Sent notices</h3>'+msgs(D.sent);
    return"<h3>Reports received</h3>"+msgs(D.reports);
  },function(t){
    if(t==="Classes"&&c){
      $("cls").onchange=function(){S.cls=this.value;draw("teacher")};
      $("day").onchange=function(){if(this.value){S.date=this.value;load("teacher")}};
      each("[data-a]",function(i){i.onchange=function(){send("/api/teacher/attendance","PUT",{code:c.code,student:i.dataset.a,date:S.date,present:i.checked})}});
      each("[data-g]",function(i){i.onchange=function(){send("/api/teacher/grade","PUT",{code:c.code,student:i.dataset.g,grade:i.value})}});
    }
    if(t==="Messages")$("cs").onclick=function(){var v=$("cm").value.trim();if(v)send("/api/teacher/chat","POST",{text:v})};
    if(t==="Notify students")$("nb").onclick=function(){var v=$("nt").value.trim();if(v)send("/api/teacher/notices","POST",{code:$("ns").value,text:v})};
  });
}
function student(D){
  shell("student",["Schedule","Courses","Attendance","Notices","Payments","Rewards","Events","Insurance","Messages"],function(t){
    if(t==="Schedule")return grid(D.schedule);
    if(t==="Courses")return tb(["Course","Teacher","Grade"],D.courses.map(function(c){return[esc(c.name),esc(c.teacher),c.grade==null?"-":esc(c.grade)]}));
    if(t==="Attendance")return tb(["Course","Attended","Attendance"],D.courses.map(function(c){return[esc(c.name),c.attended+" / "+c.total,c.total?Math.round(100*c.attended/c.total)+"%":"-"]}));
    if(t==="Notices")return msgs(D.notices);
    if(t==="Payments")return tb(["Item","Status"],D.payments.map(function(p){return[esc(p.item),'<span class="'+(p.status==="Unpaid"?"bad":"good")+'">'+esc(p.status)+"</span>"]}));
    if(t==="Rewards")return tb(["Type","Record"],D.records.map(function(x){return[esc(x.type),esc(x.text)]}));
    if(t==="Events")return D.activities.map(function(a){return"<p>"+esc(a.name)+(a.open?' <button class="alt" data-e="'+a.id+'" data-j="'+!a.joined+'">'+(a.joined?"Leave":"Join")+"</button>":a.joined?" (participated)":" (closed)")+"</p>"}).join("");
    if(t==="Insurance")return tb(["Plan","Status"],D.insurance.map(function(x){return[esc(x.plan),esc(x.status)]}));
    var seen={};
    return'<label for="to">Send to</label><select id="to">'+D.courses.filter(function(c){return!seen[c.teacherId]&&(seen[c.teacherId]=1)}).map(function(c){return'<option value="'+c.teacherId+'">'+esc(c.teacher)+"</option>"}).join("")+'</select><label for="mt">Message or report</label><textarea id="mt" rows="4"></textarea><p><button id="ms">Send</button></p><h3>Sent</h3>'+msgs(D.sent);
  },function(t){
    if(t==="Events")each("[data-e]",function(b){b.onclick=function(){send("/api/student/activities/"+b.dataset.e,"POST",{join:b.dataset.j==="true"})}});
    if(t==="Messages")$("ms").onclick=function(){var v=$("mt").value.trim();if(v)send("/api/student/messages","POST",{to:$("to").value,text:v})};
  });
}

/* ---- Account button (top right) ---- */
function acct(){
  var b=$("acct-b"),m=$("acct-m");
  b.className=S.user?"in":"";
  b.innerHTML=S.user?esc(S.me.name.charAt(0)):'<svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z"/></svg>';
  b.setAttribute("aria-label",S.user?"Account menu, logged in":"Account menu, not logged in");
  m.innerHTML=S.user?'<a href="#'+S.user+'-portal">My portal</a><button id="lo">Log out</button>':'<p>Not logged in</p><a href="#student-login">Student login</a><a href="#teacher-login">Teacher login</a><p>New here?</p><a href="#applicants">Sign up to apply</a>';
  m.hidden=true;b.setAttribute("aria-expanded","false");
  if(S.user)$("lo").onclick=function(){logout()};
}
$("acct-b").onclick=function(e){e.stopPropagation();var m=$("acct-m");m.hidden=!m.hidden;this.setAttribute("aria-expanded",String(!m.hidden))};
$("acct-m").addEventListener("click",function(e){if(e.target.tagName==="A")this.hidden=true});
document.addEventListener("click",function(e){var m=$("acct-m");if(!m.hidden&&!m.contains(e.target)){m.hidden=true;$("acct-b").setAttribute("aria-expanded","false")}});
document.addEventListener("keydown",function(e){if(e.key==="Escape"){$("acct-m").hidden=true;$("acct-b").setAttribute("aria-expanded","false")}});

/* ---- Application form ---- */
$("apply").onsubmit=function(ev){
  ev.preventDefault();var f=this;
  api("/api/applications","POST",Object.fromEntries(new FormData(f)))
    .then(function(){f.reset();$("apply-msg").textContent="Application sent."})
    .catch(function(e){$("apply-msg").textContent=e.message});
};
// Ask the server whether we are already logged in, then show the page
api("/api/me").then(setUser).catch(function(){}).then(function(){S.ready=true;route()});
