const $=s=>document.querySelector(s);
const hash=new URLSearchParams(location.hash.slice(1));
history.replaceState(null,"",location.pathname);
let ar=localStorage.getItem("atlas-lang")==="ar";
let setup=false,id="";
const callback=hash.get("access_token");
hash.delete("refresh_token");
hash.delete("access_token");
let mode=hash.has("hash")||callback?"verify":hash.has("enroll")?"enroll":"login";
const t=(en,arabic)=>ar?arabic:en;
function draw(){
  document.documentElement.dir=ar?"rtl":"ltr";
  document.documentElement.lang=ar?"ar":"en";
  $("#lang").textContent=t("العربية","English");
  $("#private").textContent=t("Invitation only","للمدعوين فقط");
  $("#label").textContent=t("PRIVATE WORKSPACE","مساحة عمل خاصة");
  const titles={
    login:t("Welcome back","مرحباً بعودتك"),recover:t("Reset password","استعادة كلمة المرور"),
    verify:t("Confirm your email","تأكيد بريدك الإلكتروني"),password:t("Set a password","اختيار كلمة مرور"),
    enroll:t("Protect your account","حماية الحساب"),challenge:t("Two-step verification","التحقق بخطوتين")
  };
  $("h1").textContent=titles[mode];
  $("#hint").textContent=({
    login:t("Sign in to your PontLook Atlas workspace.","سجّل الدخول إلى مساحة عمل بونت لوك أطلس."),
    password:t("Use at least 12 characters.","استخدم 12 حرفاً على الأقل."),
    verify:t("Enter the email that received this link to continue.","أدخل البريد الإلكتروني الذي تلقى الرابط للمتابعة."),
    recover:t("Enter your invited email address.","أدخل البريد الإلكتروني الذي تلقى الدعوة."),
    enroll:t("Set up a time-based authenticator app.","أعدّ تطبيق المصادقة بالرمز المؤقت."),
    challenge:id?t("Add the key below to your authenticator, then enter the code.","أضف المفتاح أدناه إلى تطبيق المصادقة ثم أدخل الرمز."):t("Enter the code from your authenticator.","أدخل رمز تطبيق المصادقة.")
  })[mode];
  $("#mail span").textContent=t("Email address","البريد الإلكتروني");
  $("#pass span").textContent=t("Password","كلمة المرور");
  $("#otp span").textContent=t("Six-digit code","الرمز المكون من ستة أرقام");
  for(const [s,show] of [["#mail",["login","recover","verify"].includes(mode)],["#pass",["login","password"].includes(mode)],["#otp",mode==="challenge"]]){
    $(s).hidden=!show;
    $(s+" input").disabled=!show;
  }
  $("#pass input").autocomplete=mode==="password"?"new-password":"current-password";
  $("#pass input").minLength=mode==="password"?12:1;
  $("#submit").textContent=mode==="login"?t("Sign in","دخول"):mode==="recover"?t("Send reset link","إرسال رابط الاستعادة"):t("Continue","متابعة");
  $("#other").textContent=mode==="login"?t("Forgot password?","نسيت كلمة المرور؟"):t("Back to sign in","العودة لتسجيل الدخول");
}
$("#lang").onclick=()=>{ar=!ar;localStorage.setItem("atlas-lang",ar?"ar":"en");draw()};
$("#other").onclick=()=>{
  if(!["login","recover"].includes(mode)){location.replace("/login");return}
  mode=mode==="login"?"recover":"login";$("form").reset();$("[role=status]").textContent="";draw();
};
$("form").onsubmit=async e=>{
  e.preventDefault();
  const status=$("[role=status]");
  status.textContent="";
  $("#submit").disabled=$("#other").disabled=true;
  try{
    const body={};
    if(!$("#mail").hidden)body.email=$("#mail input").value;
    if(!$("#pass").hidden)body.password=$("#pass input").value;
    if(mode==="verify"){
      body.type=hash.get("type");
      if(callback)body.access_token=callback;
      else body.hash=hash.get("hash");
    }
    if(mode==="challenge"){body.code=$("#otp input").value;body.id=id}
    const res=await fetch("/auth/"+mode,{method:"POST",headers:{"Content-Type":"application/json","x-atlas-write":"1"},body:JSON.stringify(body)});
    if(!res.ok)throw Error(String(res.status));
    const data=await res.json();
    $("form").reset();
    if(mode==="recover"){status.textContent=t("If eligible, check your inbox.","تحقق من بريدك إن كان الحساب مؤهلاً.");return}
    if(mode==="verify")setup=true;
    if(mode==="enroll"){id=data.id;$("#secret").textContent=data.secret;mode="challenge"}
    else if(data.mfa)mode="challenge";
    else if(setup&&mode!=="password")mode="password";
    else {location.replace("/");return}
    draw();
  }catch(err){
    status.textContent=err.message==="429"?t("Please wait a minute.","انتظر دقيقة."):err.message==="503"?t("Sign-in service unavailable.","خدمة الدخول غير متاحة."):t("Check your details or request a new link.","تحقق من بياناتك أو اطلب رابطاً جديداً.");
  }finally{$("#submit").disabled=$("#other").disabled=false}
};
draw();
