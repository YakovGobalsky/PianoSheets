class MidiDevice {
	constructor(onMidiMessage = null) {
		this.device = null;
		this.onMidiMessageHandler = onMidiMessage;
		this.noteEndTime = new Set();
		this.onDeviceChanged = null;
	}

	connect(newDevice) {
		if (this.device) {
			//2do: send mute all
			this.device.onmidimessage = null;
			this.noteEndTime = new Set();
		}
		this.device = newDevice;
		this.onDeviceChanged?.(this.device?.name ?? '');
		console.log(`Connected: ${this.device?.name}`);

		if (this.device) {
			this.device.onmidimessage = this.onMidiMessageHandler;
		}
		//2do: add ondevicelost logic
	}

	playTestNote() {
		this.device?.send([0x90, 69, 127]);
		setTimeout(() => this.device?.send([0x80, 69, 0]), 250);
	}

	play(channel, note, velocity) {
		if (this.device) {
			this.device.send([0x90 | channel, note, velocity], timeOn);
		}
	}

	play(channel, note, velocity, timeOn, timeOff) {//, timeStart
		if (this.device) {
			if (timeOff) {
				if (this.noteEndTime.has(note)) {
					const storedTime = this.noteEndTime.get(note);
					if (storedTime >= timeOn) {
						timeOn = storedTime + 1;
					}
					if (timeOff <= timeOn) {
						timeOff = timeOn + 1;
					}
				}
				this.noteEndTime[note] = timeOff;
			}
			this.device.send([0x90 | channel, note, velocity], timeOn);
			if (timeOff) {
				this.device.send([0x80 | channel, note, velocity], timeOff);
			}
		}
	}

	stop(channel, note) {
		if (this.device) {
			this.device.send([0x80 | channel, note, 0]);
		}
	}
}