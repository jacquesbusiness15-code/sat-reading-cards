import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { audioClips } from './audioClips';

let player: AudioPlayer | null = null;

/**
 * Says a word aloud so its pronunciation can be heard: the recording bundled with the app, or the phone's own
 * speech engine for a word that has none.
 */
export function say(word: string) {
  const clip = audioClips[word.toLowerCase()];
  try {
    player?.remove();
    player = null;
    if (clip === undefined) {
      void Speech.stop();
      Speech.speak(word, { language: 'en-US', rate: 0.85 });
      return;
    }
    player = createAudioPlayer({ uri: clip });
    player.play();
  } catch {
    // No sound on this device: nothing is said.
  }
}
