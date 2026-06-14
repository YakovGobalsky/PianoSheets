class NotesSet {
	constructor(control) {
		this.control = control;
		this.pressed = new Set();
		this.target = new Set();
		this.targetsLeft = new Set();
		this.promiseCallback = null;
		this.controlHandler = this.checkControl.bind(this);
		setTimeout(this.controlHandler, 500);
	}

	checkControl() {
		if (this.promiseCallback != null && this.control.isStop()) {
			this.promiseCallback?.();
			this.promiseCallback = null;
		}
		setTimeout(this.controlHandler, 50);
	}

	setTargetNotes(notes) {
		this.targetsLeft = new Set(notes.map(note => note.halfTone + 12));
		this.target = new Set(this.targetsLeft);
	}

	clear() {
		//this.pressed.clear();
		this.targetsLeft.clear();
		this.target.clear();
	}

	add(item) {
		this.pressed.add(item);
		if (this.targetsLeft.has(item)) {
			this.targetsLeft.delete(item);
			if (!this.targetsLeft.size) {
				this.promiseCallback?.();
				this.promiseCallback = null;
			}
		} else {
			this.OnError?.();
		}
	}

	delete(item) {
		this.pressed.delete(item);
	}

	waitUntilEmpty() {
		if (this.targetsLeft.size) {
			return new Promise((resolve) => {
				this.promiseCallback = resolve;
			});
		}
		return Promise.resolve();
	}
}