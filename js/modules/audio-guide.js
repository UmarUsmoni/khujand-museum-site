/** Lock-screen and headset controls for the audio guide created in js/main.js. */
export function initAudioGuide() {
  const audio = window.museumGuideAudio;
  if (!audio || !('mediaSession' in navigator)) return;
  audio.addEventListener('play', () => {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: document.querySelector('#agTrackName')?.textContent || 'Эхо Худжанда',
      artist: 'Исторический музей Согдийской области',
      album: 'Эхо Худжанда'
    });
  });
  const actions = {
    play: () => audio.play(),
    pause: () => audio.pause(),
    seekbackward: () => { audio.currentTime = Math.max(0, audio.currentTime - 10); },
    seekforward: () => { audio.currentTime = Math.min(audio.duration || 0, audio.currentTime + 10); }
  };
  Object.entries(actions).forEach(([name, handler]) => navigator.mediaSession.setActionHandler(name, handler));
}
