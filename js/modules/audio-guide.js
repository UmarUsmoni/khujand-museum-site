/** Lock-screen and headset controls for the audio guide created in js/main.js. */
export function initAudioGuide() {
  const audio = window.museumGuideAudio;
  const track = document.getElementById('agTrackName');
  if (!audio || !track || !('mediaSession' in navigator)) return;
  const text = (selector) => document.querySelector(selector)?.textContent || '';
  const tell = () => {
    navigator.mediaSession.metadata = new MediaMetadata({ title: track.textContent, artist: text('.logo-text strong'), album: text('#agModalHeaderTitle') });
  };
  audio.addEventListener('play', tell);
  new MutationObserver(() => { if (!audio.paused) tell(); }).observe(track, { childList: true }); // the next chapter, another language
  const actions = {
    play: () => audio.play(),
    pause: () => audio.pause(),
    seekbackward: () => { audio.currentTime = Math.max(0, audio.currentTime - 10); },
    seekforward: () => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); }
  };
  Object.entries(actions).forEach(([name, handler]) => navigator.mediaSession.setActionHandler(name, handler));
}
