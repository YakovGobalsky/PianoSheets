class FileManagerUI {
	constructor(storageInstance, settingsManager, options = {}) {
		this.storage = storageInstance;
		this.settingsManager = settingsManager;

		this.onFileOpen = options.onFileOpen;

		this.fileGrid = document.getElementById('fileGrid');
		this.fileInput = document.getElementById('fileInput');
		this.contextMenu = document.getElementById('contextMenu');
		this.directionBtn = document.getElementById('directionBtn');
		this.sortButtonsContainer = document.getElementById('sortButtonsContainer');

		this.selectedFileId = null;

		this.registeredComparators = {};
		this.sortDirection = 1;
		this.sortKey = 'name';
		this.addSortButton("name", "File name", (file1, file2) => file1?.name?.localeCompare(file2?.name ?? ''));
	}

	async renderFiles() {
		this.fileGrid.innerHTML = '';
		const files = await this.storage.getAllFilesList();
		const comp = this.registeredComparators[this.sortKey];

		files.sort((a, b) => comp(a, b) * this.sortDirection);

		files.forEach(file => {
			const card = document.createElement('div');
			card.className = 'file-card';
			card.innerHTML = `<div class="file-title">${file.metadata.title}</div><div class="file-author">${file.metadata.author}</div><div class="file-name">${file.name}</div></div>`;

			card.addEventListener('click', async () => {
				const fileData = await this.storage.loadFile(file.id);
				fileData.metadata.save = this.storage.updateFileMetadata.bind(this.storage, fileData.id, fileData.metadata); //проверить сохранение
				if (fileData) {
					this.onFileOpen(fileData, file.metadata);
				}
			});

			//2do: add hold
			card.addEventListener('contextmenu', (e) => {
				e.preventDefault();
				this.selectedFileId = file.id;
				this.contextMenu.style.top = `${e.pageY}px`;
				this.contextMenu.style.left = `${e.pageX}px`;
				this.contextMenu.style.display = 'block';
			});

			this.fileGrid.appendChild(card);
		});
	}

	addSortButton(id, label, comparatorFn) {
		this.registeredComparators[id] = comparatorFn;
		const btn = document.createElement('button');
		btn.className = 'sort-btn';
		btn.id = `sort-btn-${id}`;
		btn.textContent = label;

		btn.addEventListener('click', async () => {
			if (this.sortKey == id) {
				this.changeSortDirection();
				return;
			}
			document.querySelector(`#sort-btn-${this.sortKey}`)?.classList?.remove('active');
			btn.classList.add('active');
			this.sortKey = id;
			this.settingsManager.settings.sortOrder = this.sortKey;

			this.settingsManager.save();
			this.renderFiles();
		});

		if (this.sortButtonsContainer) {
			this.sortButtonsContainer.appendChild(btn);
		}
	}

	async changeSortDirection() {
		this.sortDirection = this.sortDirection === 1 ? -1 : 1;
		this.settingsManager.settings.sortDirection = this.sortDirection;
		this.updateDirectionIcon();
		this.settingsManager.save();
		this.renderFiles();
	}

	updateDirectionIcon() {
		this.directionBtn.textContent = this.sortDirection === 1 ? '▲' : '▼';
	}

	async init() {
		this.directionBtn.addEventListener('click', this.changeSortDirection.bind(this));

		this.fileInput.addEventListener('change', this.uploadFile.bind(this));

		document.addEventListener('click', () => this.contextMenu.style.display = 'none');

		document.getElementById('menuDelete').addEventListener('click', async () => {
			if (this.selectedFileId && confirm('Delete file?')) {
				await this.storage.deleteFile(this.selectedFileId);
				this.renderFiles();
			}
		});

		document.getElementById('menuRename').addEventListener('click', async () => {
			if (!this.selectedFileId) return;
			const fileData = await this.storage.loadFile(this.selectedFileId);
			const newName = prompt('New file name:', fileData.name);
			if (newName && newName.trim()) {
				await this.storage.renameFile(this.selectedFileId, newName.trim());
				this.renderFiles();
			}
		});

		document.getElementById('menuEditTitle').addEventListener('click', this.editMetadataField.bind(this, 'title'));
		document.getElementById('menuEditAuthor').addEventListener('click', this.editMetadataField.bind(this, 'author'));
	}

	async uploadFile(e) {
		const files = e.target.files;
		if (files?.length > 0) {
			const metadata = {
				title: 'no title',
				author: 'unknown',
				blocks: null,
				tags: []
			};
			try {
				const contentText = await files[0].text();
				const parser = new DOMParser();
				const xmlDoc = parser.parseFromString(contentText, "application/xml");
				metadata.title = xmlDoc.querySelector('work-title')?.textContent;
				metadata.author = xmlDoc.querySelector('creator[type="composer"]')?.textContent;
			} catch (e) {
				console.error(`XML error: ${e}`);
			}
			const newId = await this.storage.uploadFile({ name: files[0].name, content: files[0], metadata: metadata });
			this.fileInput.value = '';
			//this.onFileOpen?.();
			this.renderFiles();
		}
	}

	async editMetadataField(fieldName) {
		if (!this.selectedFileId) return;
		const fileData = await this.storage.loadFile(this.selectedFileId);
		const newValue = prompt(`Enter new ${fieldName}:`, fileData.metadata[fieldName]);
		if (newValue != null) {
			fileData.metadata[fieldName] = newValue;
			await this.storage.updateFileMetadata(this.selectedFileId, fileData.metadata);
			this.renderFiles();
		}
	}

	applyLoadedSettings() {
		this.sortKey = this.settingsManager.settings.sortOrder || 'name';
		this.sortDirection = this.settingsManager.settings.sortDirection || 1;
		this.updateDirectionIcon();

		const activeBtn = document.getElementById(`sort-btn-${this.sortKey}`);
		if (activeBtn) {
			activeBtn.classList.add('active');
		}
	}
}
