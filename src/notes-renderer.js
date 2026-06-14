var noteqq = null;

const NotesRenderer = {
	osmd: null,
	cursor: null,
	bmp: 120,
	timerCursor: null,
	canvas: null,
	additionalNotes: new Map(),
	notes: [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6], //12 keys CCDDEFFGGAAB
	notesIsSharp: [false, true, false, true, false, false, true, false, true, false, true, false],
	noteSize: 4, // circle size
	noteXOffset: 0, // user note offset
	userBlocks: [],
	curBlockIndex: 0,

	init() {
		this.osmd = new opensheetmusicdisplay.OpenSheetMusicDisplay("score-container", {
			followCursor: true,
			//backend: 'canvas'
		});
		this.modifyRenderMethod();
	},

	tryCreateLocalCanvas() {
		const osmdCanvas = document.getElementById("score-container").querySelector("svg");//NotesRenderer.osmd.Drawer.backend.canvas;
		if (this.canvas == null) {
			this.canvas = document.createElement('canvas');
			this.canvas.id = 'localcanvas';
			this.canvas.style.zIndex = osmdCanvas.style.zIndex + 1;
			this.canvas.style.position = 'absolute';
			this.canvas.style.left = '0px';
			this.canvas.style.top = '0px';
		}
		osmdCanvas.parentElement.appendChild(this.canvas);
		const width = osmdCanvas.width.baseVal.value;
		const height = osmdCanvas.height.baseVal.value;
		this.canvas.width = width;
		this.canvas.height = height;
		this.canvas.style.width = `${width}px`;
		this.canvas.style.height = `${height}px`;
	},

	modifyRenderMethod() {
		const originalRender = this.osmd.render.bind(this.osmd);

		this.osmd.render = async function (...args) {
			await originalRender(...args);
			//await new Promise(resolve => setTimeout(resolve, 1000));
			//console.log(`osmd.OnRender`);
			NotesRenderer.tryCreateLocalCanvas();
			NotesRenderer.redrawUserData();
			NotesRenderer.redrawUserBlocks();
		};
	},

	get cursor() {
		return this.osmd.cursor
	},

	async load(data) {
		await this.osmd?.load(data).then(() => {
			this.osmd.render();

			this.cursor.show();
			this.cursor.reset();
			this.bpm = this.osmd.Sheet?.DefaultTempoBPM || 120;
			this.osmd.Sheet.Rules.CursorIgnoreRepetitions = true;
		})
	},

	generateDefaultBlocks() {
		const blocks = [];
		const length = 2;
		for (let i = 0; i < this.osmd.Sheet.SourceMeasures.length; i += length) {
			blocks.push({
				start: i,
				end: Math.min(i + length, this.osmd.Sheet.SourceMeasures.length)
			});
		};

		return blocks;
	},

	getNoteDuration(note) {
		return note.Length.RealValue * (4 * 60000 / this.bpm);//2do: add local bpm
	},

	moveCursor(targetMeasure) {
		let watchdog = 999;
		this.osmd.cursor.hide();
		this.osmd.cursor.reset();
		//2do: rewrite? ?modify osmd?
		if (this.osmd.cursor.Iterator.CurrentMeasureIndex > targetMeasure) {
			while (--watchdog > 0 && this.osmd.cursor.Iterator.CurrentMeasureIndex > targetMeasure) {
				this.osmd.cursor.previousMeasure();
			}
		} else {
			while (--watchdog > 0 && this.osmd.cursor.Iterator.CurrentMeasureIndex < targetMeasure) {
				this.osmd.cursor.nextMeasure();
			}
		}
		this.osmd.cursor.show();
		this.osmd.cursor.update();
	},

	GetPos(bbox) {
		if (bbox) {
			const ppos = this.GetPos(bbox.Parent);
			return { x: ppos.x + bbox.absolutePosition.x, y: ppos.y + bbox.absolutePosition.y };
		} else {
			return { x: 0, y: 0 };
		}
	},

	highlightCursorError() {
		let colour = '#f50';
		this.cursor.cursorElement.style.borderLeft = `3px solid ${colour}`;//2do: выбрать другую индикацию - курсор сдвигается на ширину бордюра; стрёмно выглядит
		clearTimeout(this.timerCursor);
		this.timerCursor = setTimeout(() => {
			this.cursor.cursorElement.style.borderLeft = ``;
		}, 500);
	},

	getClosesNoteToMidi(midiNoteNumber, notes) {
		let closestNote = null;
		let closestDist = 0;
		notes.forEach(note => {
			const dist = Math.abs(note.sourceNote.halfTone + 12 - midiNoteNumber);
			if (!closestNote || dist < closestDist) {
				closestDist = dist;
				closestNote = note;
			}
		});
		return closestNote;
	},

	getRealNoteFromMidi(midiNoteNumber) {
		return Math.floor(midiNoteNumber / 12) * 7 + NotesRenderer.notes[midiNoteNumber % 12];
	},

	drawMidiNoteAtCursor(midiNoteNumber, color) {
		const note = NotesRenderer.getClosesNoteToMidi(midiNoteNumber, NotesRenderer.osmd.cursor.GNotesUnderCursor());
		if (note) {
			const bbox = note.boundingBox;
			let rctNote = NotesRenderer.osmd.drawer.applyScreenTransformationForRect({
				x: bbox.AbsolutePosition.x + bbox.BorderMarginLeft,
				y: bbox.AbsolutePosition.y + bbox.BorderMarginTop,
				width: bbox.BorderMarginRight - bbox.BorderMarginLeft,
				height: bbox.BorderMarginBottom - bbox.BorderMarginTop
			});

			delta = NotesRenderer.getRealNoteFromMidi(note.sourceNote.halfTone + 12) - NotesRenderer.getRealNoteFromMidi(midiNoteNumber);
			const pos = { x: rctNote.x + this.noteXOffset, y: rctNote.y + delta * 5, color: color };
			//console.log(`Delta: ${delta} ${NotesRenderer.getRealNoteFromMidi(note.sourceNote.halfTone + 12)} vs ${NotesRenderer.getRealNoteFromMidi(midiNoteNumber)}. Pos: ${rctNote.y} vs ${rctNote.y + delta * 5}`);
			NotesRenderer.additionalNotes.set(midiNoteNumber, pos);

			NotesRenderer.drawNote(this.canvas.getContext('2d'), pos);
		}
	},

	drawNote(context, pos) {
		context.beginPath();
		context.arc(pos.x, pos.y, this.noteSize, 0, 2 * Math.PI);
		context.fillStyle = pos.color;
		context.fill();
	},

	clearMidiNoteAtCursor(midiNoteNumber) {
		if (this.additionalNotes.has(midiNoteNumber)) {
			const pos = this.additionalNotes.get(midiNoteNumber);
			this.additionalNotes.delete(midiNoteNumber);
			const context = this.canvas.getContext('2d');
			context.clearRect(pos.x - this.noteSize - 1, pos.y - this.noteSize - 1, 2 * (this.noteSize + 1), 2 * (this.noteSize + 1));
			NotesRenderer.redrawUserData();
		}
	},

	redrawUserData() {
		this.additionalNotes.forEach((pos, _) => {
			this.drawNote(this.canvas.getContext('2d'), pos);
		});
	},

	setBlocksInfo(blocks, curBlockIndex, redraw = false) {
		this.userBlocks = blocks;
		this.curBlockIndex = curBlockIndex;
		if (redraw) {
			NotesRenderer.redrawUserBlocks();
		}
	},

	getMeasureGCorners(measuresList) {
		const res = {
			lt: { x: Number.MAX_SAFE_INTEGER, y: Number.MAX_SAFE_INTEGER },
			rb: { x: 0, y: 0 }
		}
		measuresList.forEach(measure => {
			const bbox = measure.PositionAndShape;
			let rctBBox = NotesRenderer.osmd.drawer.applyScreenTransformationForRect({
				x: bbox.AbsolutePosition.x + bbox.BorderMarginLeft,
				y: bbox.AbsolutePosition.y + bbox.BorderMarginTop,
				width: bbox.BorderMarginRight - bbox.BorderMarginLeft,
				height: bbox.BorderMarginBottom - bbox.BorderMarginTop
			});
			res.lt.x = Math.min(res.lt.x, rctBBox.x);
			res.lt.y = Math.min(res.lt.y, rctBBox.y);
			res.rb.x = Math.max(res.rb.x, rctBBox.x + rctBBox.width);
			res.rb.y = Math.max(res.rb.y, rctBBox.y + rctBBox.height);
		});
		return res;
	},

	clearUserBlocks() {
		const context = this.canvas.getContext('2d');
		context.clearRect(0, 0, this.canvas.width, this.canvas.height);
	},

	redrawUserBlocks() {
		const context = this.canvas.getContext('2d');
		const measures = NotesRenderer.osmd.GraphicSheet.MeasureList;
		this.userBlocks.forEach((block, blockindex) => {
			let start = this.getMeasureGCorners(measures[block.start]);
			let end = this.getMeasureGCorners(measures[block.end - 1]);

			context.beginPath();
			context.fillStyle = blockindex == this.curBlockIndex ? '#0f02' : '#0ff2';
			context.strokeStyle = blockindex == this.curBlockIndex ? '#0f0' : '#0ff';
			context.lineWidth = 1;

			context.clearRect(start.lt.x, start.lt.y - 15, 15, 15);
			context.beginPath();
			context.moveTo(start.lt.x, start.lt.y + 15 - 15);
			context.lineTo(start.lt.x, start.lt.y - 15);
			context.lineTo(start.lt.x + 15, start.lt.y - 15);
			context.stroke();
			if (blockindex == this.curBlockIndex) {
				context.fill();
			}

			context.clearRect(end.rb.x - 15, end.rb.y - 15 + 15, 15, 15);
			context.beginPath();
			context.moveTo(end.rb.x, end.rb.y - 15 + 15);
			context.lineTo(end.rb.x, end.rb.y + 15);
			context.lineTo(end.rb.x - 15, end.rb.y + 15);
			context.stroke();
			//context.fill();
			if (blockindex == this.curBlockIndex) {
				context.fill();
			}
		});
	}
}


