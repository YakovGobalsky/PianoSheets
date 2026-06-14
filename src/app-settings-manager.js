class ApplicationSettingsManager {
	constructor(storageInstance, fieldIds) {
		this.storage = storageInstance;
		this.fieldIds = fieldIds;
		this.fields = {};
		this.fieldIds.forEach(id => {
			this.fields[id] = document.getElementById(id);
		});
		this.extraParams = {};

		this.defaultSettings = {
			midiIn: '',
			midiOut: '',
			midiLed: '',
			midiOutSelfNotes: true,
			midiOutSelfChannelNum: 1,
			midiOutSelfChannelAsInput: true,
			midiLedRobot: 1,
			midiLedL: 5,
			midiLedR: 6
		};

		this.bindEvents();
	}

	updateDependencies() {
		this.fields.midiOutSelfChannelNum.disabled = this.fields.midiOutSelfChannelAsInput.checked;
		document.getElementById('midiOutSelfNotesParams').style.display = this.fields.midiOutSelfNotes.checked ? '' : 'none';
	}

	readSettings() {
		this.fieldIds.forEach(id => {
			if (this.fields[id].type == 'checkbox') {
				this.settings[id] = this.fields[id].checked;
			} else {
				this.settings[id] = this.fields[id].value;
			}
		});
	}

	async save() {
		await this.storage.saveSettings(this.settings);
	}

	async loadAndApply() {
		this.settings = await this.storage.loadSettings(this.defaultSettings);

		this.fieldIds.forEach(id => {
			if (this.fields[id].type == 'checkbox') {
				this.fields[id].checked = this.settings[id] || false;
			} else {
				this.fields[id].value = this.settings[id] || '';
			}
		});

		this.updateDependencies();
		return this.settings;
	}

	bindEvents() {
		this.fieldIds.forEach(id => {
			if (this.fields[id].tagName == 'INPUT') {
				this.fields[id].addEventListener('input', async () => {
					this.updateDependencies();
					this.readSettings();
					this.save();
				});
			} else {
				this.fields[id].addEventListener('change', async () => {
					this.updateDependencies();
					this.readSettings();
					this.save();
				});
			}
		});
	}
}
