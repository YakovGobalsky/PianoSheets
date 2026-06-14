document.addEventListener('DOMContentLoaded', () => {
	const storageInstance = new LocalFilesStorage();
	const settingsInstance = new LocalSettingsStorage();

	const settingsFieldIds = ['midiIn', 'midiOut', 'midiLed', 'midiOutSelfNotes', 'midiOutSelfChannelNum', 'midiOutSelfChannelAsInput', 'midiLedRobot', 'midiLedL', 'midiLedR'];
	const appSettings = new ApplicationSettingsManager(settingsInstance, settingsFieldIds);

	const fileManagerPopup = new PopupWindow('popupFilesManager');
	const settingsPopup = new PopupWindow('popupSettings');
	const app = new App(appSettings);

	const fileManager = new FileManagerUI(storageInstance, appSettings, {
		onFileOpen: async (fileInfo) => {
			const contentText = await fileInfo.content.text();
			//console.log(`file load`);
			app.loadFile(contentText, fileInfo.metadata);
			fileManagerPopup.close();
		}
	});

	fileManager.addSortButton("title", "Title", (file1, file2) => file1?.metadata?.title?.localeCompare(file2?.metadata?.title ?? ''));
	fileManager.addSortButton("author", "Author", (file1, file2) => file1?.metadata?.author?.localeCompare(file2?.metadata?.author ?? ''));
	//fileManager.addSortButton("genre", "Genre", (file1, file2) => file1?.metadata?.genre?.localeCompare(file2?.metadata?.genre ?? ''));
	//fileManager.addSortButton("tags", "Tags", );

	async function startSystem() {
		await fileManager.init();
		await app.init();

		const savedConfig = await appSettings.loadAndApply();
		app.applyLoadedSettings();
		fileManager.applyLoadedSettings();

		await fileManager.renderFiles();

		fileManagerPopup.open();
		document.getElementById('btn-open-files').addEventListener('click', () => fileManagerPopup.open());
		document.getElementById('btn-open-settings').addEventListener('click', () => settingsPopup.open());
	}

	startSystem();
});