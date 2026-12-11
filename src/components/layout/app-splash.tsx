/**
 * Opening screen on phones and the installed app: the brand cart rolling, as in the admin loader.
 * Shown once per visit (browser tab), then it fades out when the page has loaded.
 * It is plain HTML + a tiny inline script so it paints before React loads; React never changes it.
 */
const SCRIPT = `(function(){
  var d=document.documentElement;
  var show=false;
  try{
    show=matchMedia("(max-width: 767px), (display-mode: standalone)").matches && !sessionStorage.getItem("bs-splash");
    if(show) sessionStorage.setItem("bs-splash","1");
  }catch(e){}
  if(!show){d.setAttribute("data-splash","off");return;}
  var t0=Date.now(),done=false;
  function hide(){
    if(done)return;done=true;
    setTimeout(function(){
      d.setAttribute("data-splash","out");
      setTimeout(function(){d.setAttribute("data-splash","off");},450);
    },Math.max(0,900-(Date.now()-t0)));
  }
  if(document.readyState==="complete")hide();else addEventListener("load",hide,{once:true});
  setTimeout(hide,4000);
})();`;

export function AppSplash({ label }: { label: string }) {
  return (
    <>
      <div id="bs-splash" role="status" aria-label={label}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/logo-cart.webp" alt="" width={512} height={525} fetchPriority="high" decoding="async" />
        <span className="bs-splash-road" aria-hidden />
      </div>
      <noscript>
        <style>{`#bs-splash{display:none!important}`}</style>
      </noscript>
      <script dangerouslySetInnerHTML={{ __html: SCRIPT }} />
    </>
  );
}
