export function PlayIcon({playing}:{playing:boolean}) {
 return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{playing?<path d="M6 4h4v16H6zm8 0h4v16h-4z"/>:<path d="M7 4v16l13-8z"/>}</svg>;
}
export function TrackIcon({direction}:{direction:'previous'|'next'}) {
 return <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">{direction==='previous'?<path d="M5 4h2v16H5zm3 8 11-8v16z"/>:<path d="M17 4h2v16h-2zM5 4l11 8-11 8z"/>}</svg>;
}
