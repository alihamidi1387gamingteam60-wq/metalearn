import {HeroCodeEditor} from './HeroCodeEditor';
import './hero-art.css';

/** A decorative orbit surrounding the live code-editor illustration. */
export function HeroArt({fa}:{fa:boolean}) {
 return <div className="hero-art-stage" data-reveal="end">
  <div className="hero-cube">
   <div className="hero-cube__aura" aria-hidden="true" />
   <div className="hero-cube__ring hero-cube__ring--outer" aria-hidden="true" />
   <div className="hero-cube__ring hero-cube__ring--inner" aria-hidden="true" />
   <div className="hero-cube__orbit" aria-hidden="true">
    <span className="hero-cube__point hero-cube__point--top"><span className="hero-cube__badge"><svg viewBox="0 0 24 24"><path d="m8 6-5 6 5 6M16 6l5 6-5 6M14 3l-4 18"/></svg></span></span>
    <span className="hero-cube__point hero-cube__point--right"><span className="hero-cube__badge"><svg viewBox="0 0 24 24"><path d="M9 4H7a2 2 0 0 0-2 2v3a3 3 0 0 1-2 3 3 3 0 0 1 2 3v3a2 2 0 0 0 2 2h2M15 4h2a2 2 0 0 1 2 2v3a3 3 0 0 0 2 3 3 3 0 0 0-2 3v3a2 2 0 0 1-2 2h-2"/></svg></span></span>
    <span className="hero-cube__point hero-cube__point--bottom"><span className="hero-cube__badge"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m7 9 3 3-3 3m5 0h5"/></svg></span></span>
    <span className="hero-cube__point hero-cube__point--left"><span className="hero-cube__badge"><svg viewBox="0 0 24 24"><ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/></svg></span></span>
   </div>
   <HeroCodeEditor fa={fa} />
  </div>
 </div>;
}
