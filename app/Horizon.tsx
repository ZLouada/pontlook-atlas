// Original Gulf skyline, rendered as scalable geometry so it stays crisp on mobile.
export function Horizon(){
 return <svg className="horizon" viewBox="0 0 750 260" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
  <defs>
   <linearGradient id="sand" x2="0" y2="1"><stop stopColor="#ffe6cc"/><stop offset=".76" stopColor="#fff4de"/></linearGradient>
   <linearGradient id="sunrise" x2="0" y2="1"><stop stopColor="#ff742f"/><stop offset="1" stopColor="#ffc980"/></linearGradient>
   <linearGradient id="near"><stop stopColor="#f7b278"/><stop offset="1" stopColor="#ca512c"/></linearGradient>
   <linearGradient id="veil"><stop stopColor="#fff7ed"/><stop offset=".52" stopColor="#fff7ed" stopOpacity="0"/></linearGradient>
   <pattern id="glass" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0H5M0 0V5" stroke="#fff0cf" strokeOpacity=".6" strokeWidth=".8"/></pattern>
   <g id="palm" fill="currentColor"><path d="M-2 0Q2-21 0-44Q6-25 3 0Z"/>{[-73,-41,-12,19,50,82,120].map(a=><path key={a} transform={"translate(1 -42) rotate("+a+")"} d="M0 1Q5-18 21-14Q12-13 8-8L6-8L6-6L3-5Z"/>)}</g>
  </defs>
  <path fill="url(#sand)" d="M0 0H750V260H0Z"/>
  <circle cx="518" cy="137" r="84" fill="url(#sunrise)"/>
  {[98,116,138].map(r=><circle key={r} cx="518" cy="137" r={r} fill="none" stroke="#e9a071" strokeOpacity=".35" strokeWidth=".8"/>)}
  <g fill="#fff8e9" opacity=".83"><path d="M190 84h258l-85-5-48 2Z M530 104h210l-111-6Z M353 123h156l-80-3Z M492 148h174l-88-4Z"/></g>
  <g stroke="#9e5238" fill="none" strokeWidth="1.6" strokeLinecap="round">{[[327,85],[350,71],[374,81],[690,57]].map(([x,y])=><path key={x} transform={"translate("+x+" "+y+")"} d="M-7-2Q-2-2 0 2Q3-3 8-4"/>)}</g>
  <path fill="#ffd4a8" d="M0 182L250 155L293 163L385 138L457 178L542 157L580 161L734 106L750 108V260H0Z"/>
  <g fill="#e9a275">{Array.from({length:40},(_,i)=>{
    const h=12+(i*31%51);
    return <rect key={i} x={246+i*13} y={202-h} width={9+(i*7%10)} height={h}/>
  })}</g>
  <g fill="#cd7751">
   <path fillRule="evenodd" d="M335 204L339 112Q357 103 375 112L379 204ZM343 113Q357 163 371 113Z"/>
   <path d="M394 198L402 125L409 121L418 198ZM424 198V153L444 139V198ZM579 198V124L591 114L598 127V198ZM607 198V99L621 109L626 198ZM686 201V133L699 124L710 135V201Z"/>
   <path d="M562 192Q563 150 568 147Q577 153 575 192Z"/>
   <path fill="url(#glass)" d="M342 147H373V197H342ZM609 115H619V188H609ZM583 129H594V189H583Z"/>
  </g>
  <g fill="#a85138">
   <path d="M473 207V169H478V133H482V108H486V85H489V60H492L494 16L496 70H499V96H502V127H507V155H511V189H515V207Z"/>
   <path fill="#ffbc78" d="M492 59H494V205H492ZM485 109H487V199H485ZM479 142H481V195H479Z"/>
   <path d="M630 189L660 86L672 189Z M302 207L304 151L315 142L325 207Z"/>
   <circle cx="656" cy="123" r="7" fill="#ffce89"/>
   <path d="M516 205V185H527V172Q540 153 553 172V185H562V205ZM520 185V153L523 145L526 153V185ZM554 184V153L557 145L560 153V184Z"/>
  </g>
  <path fill="#ffbe7d" d="M0 198Q186 142 347 190T750 152V260H0Z"/>
  <path fill="#ea9057" d="M0 245Q244 225 360 196T587 203T750 190V260H0Z"/>
  <path fill="#ffce90" d="M0 237Q165 160 381 212T750 200V260H0Z"/>
  <g color="#a7492e"><use href="#palm" transform="translate(699 214) scale(1.6) rotate(6)"/><use href="#palm" transform="translate(674 222) scale(1.1) rotate(-10)"/><use href="#palm" transform="translate(393 228) scale(.8)"/></g>
  <path fill="url(#near)" d="M0 260Q250 209 391 224T641 217Q716 199 750 186V260Z"/>
  <path fill="#a84428" d="M448 260Q672 199 750 224V260Z"/>
  <path fill="url(#veil)" d="M0 0H750V260H0Z"/>
 </svg>
}
