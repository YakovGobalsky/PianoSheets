// It works on my piano

//2do:
// ?Добавить класс для ожидания с прерыванием на stop?
// ?предпросчёт нот, избавиться от notesundercursor?

// ?NotesRenderer - вынести в нормальный класс? ?зачем?

// добавить автогенерацию блоков с учётом повторов/смен размера (?вернуть повторы?)

// добавить выбор инструмента и фильтр L/R для выбранного. По умолчанию ищем инструмент с 2 руками, потом Piano, pno, p* и только потом выбираем первый - храним в метадате
// если инструментов > 1, то для других ставим две кнопки "играть+видеть"/"видеть серым"
// при смене lr: менять ожидаемые ноты||если в режиме ожидания игрока - начинать блок с начала

// проверить: иногда ноты слишком короткие ?перейти на performance?

// выбор bpm (% от bpm файла/такта?) - ?храним в метадате?
// добавить в настройки номера каналов для midi-out (для пользовательских (номер или галочка "как в midi-in"), номер для робота), led (левая, правая, ноты игрока+"галка не выводить")
// ?фиксированную ширину в настройки - сохранять в настройках файла?

// выводить в midi команду stopall при смене/выборе устройства - добавить поддержку в железо
// трекать отключения устройств, если подключили отключённое, то оно должно восстановиться

// теги для файлов с фильтром по тегам

// убрать кнопку возрастания/убывания - показывать направление в выбранной кнопке сортировки
// добавить контекстное меню по длинному нажатию
// добавить разных cc0 файлов в библиотеку "по умолчанию"
// ?при запуске загружать последний файл?

// ?добавить сохранение в облако?

class App {
	constructor(settingsManager) {
		this.settingsManager = settingsManager;
		this.deviceIn = new MidiDevice(this.onMidiIn.bind(this));
		this.deviceOut = new MidiDevice();
		this.deviceLed = new MidiDevice();

		this.isPlaying = false;

		this.statusApp = document.getElementById('status-app');
		this.statusGame = document.getElementById('status-game');
		this.iconPlayMode = document.getElementById('play-mode-icon');

		this.handsSelector = document.getElementById('hands-group');
		this.handsStatus = [{ visible: true, play: true, listen: true }, { visible: true, play: true, listen: true }];

		this.gameplayControl = { stop: false, skip: false, isStop() { return this.stop || this.skip } };
		this.userNotes = new NotesSet(this.gameplayControl);
		this.onEventError = null;

		this.blocksEditor = new NotesBlocksEditor({
			refresh: () => this.curFileMetadata.save(),
			startPlay: this.startPlay.bind(this),
			cmdPlayCurBlock: () => this.gameplayControl.skip = true
		});

		document.getElementById('switch-play-mode').onclick = () => this.gameplayControl.skip = true;

		NotesRenderer.init();
	}

	async init() {
		try {
			this.updateGameState("Waiting for midi access", '');
			this.midiAccess = await navigator.requestMIDIAccess({ software: true });

			for (let input of this.midiAccess.inputs.values()) {
				this.settingsManager.fields.midiIn.add(new Option(input.name, input.id));
			}
			for (let output of this.midiAccess.outputs.values()) {
				this.settingsManager.fields.midiOut.add(new Option(output.name, output.id));
				this.settingsManager.fields.midiLed.add(new Option(output.name, output.id));
			}

			this.handsSelector.addEventListener('change', e => this.onHandsModeChanged(e.target.value));
			this.onHandsModeChanged(document.querySelector('#hands-group input[name="btn-group"]:checked').value);

			this.settingsManager.fields.midiIn.addEventListener('change', (e) => this.deviceIn.connect(this.midiAccess.inputs.get(e.target.value)));
			this.settingsManager.fields.midiOut.addEventListener('change', (e) => this.deviceOut.connect(this.midiAccess.outputs.get(e.target.value)));
			this.settingsManager.fields.midiLed.addEventListener('change', (e) => this.deviceLed.connect(this.midiAccess.outputs.get(e.target.value)));

			this.updateGameState("Waiting for file", '');
		} catch (e) {
			this.updateGameState("App init error", e);
		}
	}

	onHandsModeChanged(val) {
		this.handsStatus[0] = { visible: ((val) & 0b11) != 0, play: ((val) & 0b01) != 0, listen: ((val) & 0b10) != 0 };
		this.handsStatus[1] = { visible: ((val >> 2) & 0b11) != 0, play: ((val >> 2) & 0b01) != 0, listen: ((val >> 2) & 0b10) != 0 };

		let cssRules = '';
		NotesRenderer?.osmd?.Sheet?.Instruments?.forEach((instrument, instIndex) => {
			instrument?.Staves?.forEach((staff, staffIndex) => {
				if (!this.handsStatus[staffIndex + 0].visible) {
					cssRules += `#score-container [id^="${instrument.Name}${instIndex}-${staffIndex + 1}"] {opacity: 0.2 !important; filter: blur(3px) !important; }\n`;
				} else if (!this.handsStatus[staffIndex + 0].listen) {
					cssRules += `#score-container [id^="${instrument.Name}${instIndex}-${staffIndex + 1}"] {opacity: 0.5 !important; filter: grayscale(50%) !important; }\n`;
				}
			});
		});
		document.getElementById('dynamic-styles').innerHTML = cssRules;
	}

	onMidiIn(message) {
		const [command, note, velocity] = message.data;
		//console.log(`MidiIn: ${command}, ${note}, ${velocity}`);
		if (command === 144 && this.blocksEditor.tryProcessMidiCommand(note, velocity > 0)) {
			return;
		}

		if (command === 144 && velocity > 0) {
			this.userNotes.add(note);
			if (this.settingsManager.settings.midiOutSelfNotes) {
				this.deviceOut.play(1, note, velocity, -1);
			}
			NotesRenderer.drawMidiNoteAtCursor(note, this.userNotes.target.has(note) ? 'green' : 'red');
		} else if (command === 128 || (command === 144 && velocity === 0)) {
			if (this.settingsManager.settings.midiOutSelfNotes) {
				this.deviceOut.stop(1, note);
			}
			NotesRenderer.clearMidiNoteAtCursor(note);
		}
	}

	updateGameState(appText, gameText) {
		this.statusApp.innerHTML = appText;
		this.statusGame.innerHTML = gameText;
	}

	async loadFile(content, metadata) {
		try {
			await this.stopCurPlay();
			await NotesRenderer.load(content);

			this.curFileMetadata = metadata;

			if (!this.curFileMetadata.blocks) {
				this.curFileMetadata.blocks = NotesRenderer.generateDefaultBlocks();
				this.curFileMetadata.save();
			}
			this.blocksEditor.setBlocks(this.curFileMetadata.blocks);
			NotesRenderer.redrawUserBlocks();
			this.startPlay(0);
		} catch (e) {
			this.updateGameState("Load file error", e);
		}
	}

	async stopCurPlay() {
		this.gameplayControl.stop = true;
		while (this.isPlaying) {
			await new Promise(resolve => setTimeout(resolve, 15));
		}
	}

	async startPlay(index) {
		if (this.gameplayControl.stop && this.isPlaying) {
			return;
		}
		NotesRenderer.cursor.hide();
		await this.stopCurPlay();
		this.gameplayLoop(index);
	}

	//2do: читабельней!
	async gameplayLoop(index) {
		this.gameplayControl.stop = false;
		this.isPlaying = true;
		let block = this.blocksEditor.tryMoveToBlock(index);
		NotesRenderer.moveCursor(block.start);
		this.gameplayControl.skip = false;
		do {
			this.iconPlayMode.innerText = '🎹';
			this.updateGameState('🎹 Play block', 'Waiting for your play...');
			this.userNotes.clear();
			let haveErrors = false;
			this.userNotes.OnError = () => { haveErrors = true; this.updateGameState('🎹 Repeat block', '<span style="color:red">Mistakes found</span>'); NotesRenderer.highlightCursorError(); };
			while (!this.gameplayControl.skip && !this.gameplayControl.stop && !haveErrors && NotesRenderer.cursor.Iterator.CurrentMeasureIndex != block.end && !NotesRenderer.cursor.Iterator.EndReached) {
				while (!this.gameplayControl.skip && !this.gameplayControl.stop && NotesRenderer.cursor.Iterator.CurrentMeasureIndex != block.end && !NotesRenderer.cursor.Iterator.EndReached) {
					let notes = NotesRenderer.cursor.NotesUnderCursor().filter(note => !note.isRest() && this.handsStatus[note.ParentStaff?.idInMusicSheet ?? 0].listen);
					this.userNotes.setTargetNotes(notes);
					notes.forEach(note => this.deviceLed.play(5, note + 12, 96));
					await this.userNotes.waitUntilEmpty();
					this.userNotes.clear();
					//if (!this.gameplayControl.stop && !this.skipCurModeCommand) {
					//await new Promise(resolve => setTimeout(resolve, this.calcDuration(notes))); //2do: заменить. добавить скип если и уже следующие ноты проиграны
					//}
					notes.forEach(note => this.deviceLed.stop(5, note + 12));
					if (!this.gameplayControl.stop) {
						NotesRenderer.cursor.next();
					}
				};
				if (!this.gameplayControl.stop && !haveErrors && !this.gameplayControl.skip) {
					block = this.blocksEditor.tryMoveToBlock(index + 1);
				}
			}
			this.userNotes.OnError = null;

			if (haveErrors || this.gameplayControl.skip) {
				this.gameplayControl.skip = false;
				NotesRenderer.moveCursor(block.start);
				this.iconPlayMode.innerText = '🎧';
				this.updateGameState('🎧 Listen block', "Robot plays...");
				if (!this.gameplayControl.stop) {
					await new Promise(resolve => setTimeout(resolve, 500)); //0.5s is fine
				}

				while (!this.gameplayControl.skip && !this.gameplayControl.stop && NotesRenderer.cursor.Iterator.CurrentMeasureIndex != block.end && !NotesRenderer.cursor.Iterator.EndReached) {
					let duration = this.playNotes(NotesRenderer.cursor.NotesUnderCursor(), this.deviceOut, 0);
					this.playNotes(NotesRenderer.cursor.NotesUnderCursor(), this.deviceOut, 5);
					if (!this.gameplayControl.stop) {
						await new Promise(resolve => setTimeout(resolve, duration));
					}
					if (!this.gameplayControl.stop) {
						NotesRenderer.cursor.next();
					}
				};
			}

			NotesRenderer.moveCursor(block.start);
			this.gameplayControl.skip = false;
		} while (!this.gameplayControl.stop && this.isPlaying);
		this.isPlaying = false;
	}

	calcDuration(notes) {
		let delayMs = notes.length > 0 ? NotesRenderer.getNoteDuration(notes[0]) : 0;
		notes.forEach(note => {
			const noteMs = NotesRenderer.getNoteDuration(note);//4/4 60bpm? measurebmp?
			delayMs = Math.min(delayMs, noteMs);
		});
		return delayMs;
	}

	playNotes(notes, midiOutput, channelId) {
		let delayMs = notes.length > 0 ? NotesRenderer.getNoteDuration(notes[0]) : 0;
		const timeStart = performance.now();
		notes.forEach(note => {
			const noteMs = NotesRenderer.getNoteDuration(note);
			delayMs = Math.min(delayMs, noteMs);

			if (!note.isRest() && this.handsStatus[note.ParentStaff?.idInMusicSheet ?? 0].listen) {
				midiOutput?.play(channelId, note.halfTone + 12, 96, timeStart, timeStart + noteMs);
			}
		});
		return delayMs;
	}

	applyLoadedSettings() {
		this.deviceIn.connect(this.midiAccess.inputs.get(this.settingsManager.fields.midiIn.value) ?? null);
		this.deviceOut.connect(this.midiAccess.outputs.get(this.settingsManager.fields.midiOut.value) ?? null);
		this.deviceLed.connect(this.midiAccess.outputs.get(this.settingsManager.fields.midiLed.value) ?? null);
	}

}
