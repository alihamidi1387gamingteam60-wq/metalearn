import {HeroCodeEditor} from './HeroCodeEditor';
import './hero-art.css';

/** Code-editor illustration in the hero. */
export function HeroArt({fa}:{fa:boolean}) {
 return <div className="hero-art-stage" data-reveal="end">
  <div className="hero-art__canvas">
   <div className="hero-art__aura" aria-hidden="true" />
   <HeroCodeEditor fa={fa} />
  </div>
 </div>;
}
