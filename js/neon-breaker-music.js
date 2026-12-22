"use strict";

// Original four-bar synth loop. Schedule a short distance ahead on the audio
// clock so an expensive frame doesn't change the musical timing.
class BreakerMusic {
  constructor() {
    this.step = 0;
    this.bass = [38,34,41,36];
    this.notes = [0,7,12,15,19,15,12,7];
  }

  stop() {
    if (!this.bus) return;
    const t = this.bus.context.currentTime;
    this.bus.gain.setTargetAtTime(0,t,.018);
    this.bus = null;
  }

  update(audio, level) {
    if (!audio || audio.state !== "running") return;
    const t = audio.currentTime;
    if (!this.bus) {
      this.bus = audio.createGain();
      this.bus.gain.value = .22;
      this.bus.connect(audio.destination);
      this.next = t+.02;
    }
    const eighth = 30/(104 + level*1.5);
    if (this.next<t) this.next=t+.02;
    while (this.next < t+.13) {
      const chord = Math.floor(this.step/8)%4;
      const base = this.bass[chord];
      const index = this.step%8;
      const hz = midi => 440 * 2**((midi-69)/12);
      if (index%2===0) {
        this.note(audio,"sine",132,.4,.19,46);
        this.note(audio,"triangle",hz(base),.34,eighth*1.8);
      }
      if (index===2 || index===6) this.note(audio,"triangle",840,.085,.085,126);
      const note = this.notes[index]+(index===3 || index===5 ? Number(chord!==0) : 0);
      this.note(audio,"sine",hz(base+12+note),index%2 ? .14 : .075,eighth*1.65);
      this.next+=eighth;
      this.step++;
    }
  }

  note(audio,type,freq,volume,length,endFreq) {
    const tone=audio.createOscillator(), gain=audio.createGain();
    const t=this.next;
    tone.type=type;
    tone.frequency.setValueAtTime(freq,t);
    if (endFreq) tone.frequency.exponentialRampToValueAtTime(endFreq,t+length*.6);
    gain.gain.setValueAtTime(0,t);
    gain.gain.linearRampToValueAtTime(volume,t+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,t+length);
    tone.connect(gain).connect(this.bus);
    tone.start(t);
    tone.stop(t+length);
  }
}
