class NotesBlocksEditor {
	constructor(settings) {
		this.blocks = null;
		this.settings = settings;
		this.curBlock = 0;
		this.startPlay = settings.startPlay;

		this.timeline = document.getElementById('blocks-timeline');

		this.blockControls = document.getElementById('block-controls');
		this.altExpandMode = false;
		this.midiCommands = new Map([
			[101, (isPressed) => { this.altExpandMode = isPressed }],
			[107, (isPressed) => { if (isPressed) { this.cmdPrevBlock() } }],
			[108, (isPressed) => { if (isPressed) { this.cmdNextBlock() } }],
			[21, (isPressed) => { if (isPressed) { this.settings.cmdPlayCurBlock() } }],
			[104, this.midiCmdExpandLeftBlock.bind(this)],
			[106, this.midiCmdExpandBlock.bind(this)],
		]);
		document.getElementById('block-cmd-expand-left').addEventListener('click', this.cmdExpandLeftBlock.bind(this));
		document.getElementById('block-cmd-expand-left-alt').addEventListener('click', this.cmdExpandLeftBlockAlt.bind(this));
		document.getElementById('block-cmd-expand-right').addEventListener('click', this.cmdExpandBlock.bind(this));
		document.getElementById('block-cmd-expand-right-alt').addEventListener('click', this.cmdExpandBlockAlt.bind(this));
		document.getElementById('block-cmd-prev').addEventListener('click', this.cmdPrevBlock.bind(this));
		document.getElementById('block-cmd-next').addEventListener('click', this.cmdNextBlock.bind(this));

		document.getElementById('block-edit').onclick = () => {
			this.timeline.classList.toggle('edit');
			this.blockControls.classList.toggle('edit');
		};
	}

	setBlocks(blocks) {
		NotesRenderer.clearUserBlocks();
		this.blocks = blocks;
		this.setCurBlock(0, false);
		this.updateBlocks();
	}

	refresh() {
		NotesRenderer.clearUserBlocks();
		this.updateBlocks();
		this.startPlay(this.curBlock);
		this.settings.refresh?.();
	}

	tryProcessMidiCommand(note, isPressed) {
		if (this.midiCommands.has(note)) {
			this.midiCommands.get(note)?.(isPressed);
			return true;
		}
		return false;
	}

	//#region Commands
	cmdPrevBlock() {
		if (this.curBlock > 0) {
			this.startPlay(this.curBlock - 1);
		}
	}

	cmdNextBlock() {
		if (this.blocks && this.curBlock < this.blocks.length - 1) {
			this.startPlay(this.curBlock + 1)
		}
	}

	cmdExpandLeftBlockAlt() {
		if (this.blocks && this.blocks[this.curBlock].start < this.blocks[this.curBlock].end - 1) {
			this.blocks[this.curBlock].start++;
			this.blocks.splice(this.curBlock, 0, {
				start: this.blocks[this.curBlock].start - 1,
				end: this.blocks[this.curBlock].start
			});
			this.curBlock++;
			this.refresh(this.curBlock);
		}
	}
	cmdExpandLeftBlock() {
		if (this.blocks && this.curBlock > 0) {
			this.blocks[this.curBlock].start--;
			if (this.blocks[this.curBlock - 1].end - 1 > this.blocks[this.curBlock - 1].start) {
				this.blocks[this.curBlock - 1].end--;
			} else {
				this.blocks.splice(this.curBlock - 1, 1);
				this.curBlock--;
			}
			this.refresh(this.curBlock);
		}
	}
	cmdExpandBlockAlt(isPressed) {
		if (this.blocks && this.blocks[this.curBlock].start < this.blocks[this.curBlock].end - 1) {
			this.blocks[this.curBlock].end--;
			this.blocks.splice(this.curBlock + 1, 0, {
				start: this.blocks[this.curBlock].end,
				end: this.blocks[this.curBlock].end + 1
			});
			this.refresh(this.curBlock);
		}
	}
	cmdExpandBlock(isPressed) {
		if (this.blocks && this.curBlock < this.blocks.length - 1) {
			this.blocks[this.curBlock].end++;
			if (this.blocks[this.curBlock + 1].start < this.blocks[this.curBlock + 1].end - 1) {
				this.blocks[this.curBlock + 1].start++;
			} else {
				this.blocks.splice(this.curBlock + 1, 1);
			}
			this.refresh(this.curBlock);
		}
	}

	midiCmdExpandLeftBlock(isPressed) {
		if (isPressed) {
			if (this.altExpandMode) {
				this.cmdExpandLeftBlockAlt();
			} else if (this.curBlock > 0) {
				this.cmdExpandLeftBlock();
			}
		}
	}
	midiCmdExpandBlock(isPressed) {
		if (isPressed) {
			if (this.altExpandMode) {
				this.cmdExpandBlockAlt();
			} else if (this.curBlock < this.blocks.length - 1) {
				this.cmdExpandBlock();
			}
		}
	}
	//#endregion

	updateBlocks() {
		this.timeline.innerHTML = "";

		function createBtn(icon, style, clickFn) {
			const btn = document.createElement('button');
			btn.className = 'badge-controls';
			btn.style = style;
			btn.innerText = icon;
			btn.addEventListener('click', clickFn);
			return btn;
		}

		this.blocks?.forEach((block, index) => {
			const badge = document.createElement('div');
			badge.className = 'block-badge' + (this.curBlock == index ? ' selected' : '');
			badge.id = `block-badge${index}`;
			badge.innerHTML = `${block.start + 1} - ${block.end}`;
			badge.addEventListener('click', () => this.startPlay(index));
			badge.style.flexGrow = block.end - block.start;
			badge.appendChild(createBtn('«', 'left:-26px;', this.cmdExpandLeftBlock.bind(this)));
			badge.appendChild(createBtn('»', 'left:2px;', this.cmdExpandLeftBlockAlt.bind(this)));
			badge.appendChild(createBtn('»', 'right:-26px;', this.cmdExpandBlock.bind(this)));
			badge.appendChild(createBtn('«', 'right:2px;', this.cmdExpandBlockAlt.bind(this)));
			this.timeline.appendChild(badge);
		});

		NotesRenderer.setBlocksInfo(this.blocks, this.curBlock);
	}

	setCurBlock(index, redraw = true) {
		document.querySelector(`#block-badge${this.curBlock}`)?.classList?.remove('selected');
		this.curBlock = index;
		document.querySelector(`#block-badge${this.curBlock}`)?.classList?.add('selected');
		if (redraw) {
			NotesRenderer.setBlocksInfo(this.blocks, this.curBlock, true);
		}
	}

	getBlock(index) {
		return this.blocks[index];
	}

	tryMoveToBlock(index) {
		if (index >= 0 && index < this.blocks.length) {
			this.setCurBlock(index);
		}
		return this.blocks[this.curBlock];
	}

	moveToNextBlock() {
		return this.tryMoveToBlock(this.curBlock + 1);
	}
}