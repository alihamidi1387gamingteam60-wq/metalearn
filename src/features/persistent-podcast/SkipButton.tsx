'use client';
import {useLocale} from '@/hooks/use-locale';

export function SkipButton({direction,disabled,onSkip}:{direction:'back'|'forward';disabled:boolean;onSkip:()=>void}) {
 const {language}=useLocale(),fa=language==='fa',back=direction==='back';
 const label=back?(fa?'۱۵ ثانیه عقب':'Back 15 seconds'):(fa?'۱۵ ثانیه جلو':'Forward 15 seconds');
 return <button type="button" className="podcast-skip" disabled={disabled} onClick={onSkip} aria-label={label} title={label}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={back?'M5 8V4L2 7l3 3V8a8 8 0 1 1-1 8':'M19 8V4l3 3-3 3V8a8 8 0 1 0 1 8'}/><text x="8" y="16">15</text></svg></button>;
}
