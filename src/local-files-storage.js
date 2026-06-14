class LocalStorage {
	constructor(dbName, storeName, storeOptions = null) {
		this.dbName = dbName;
		this.storeName = storeName;
		this.storeOptions = storeOptions;
		this.db = null;
		this.version = 2;
	}

	async initDB() {
		if (this.db) {
			return this.db;
		} else return new Promise((resolve, reject) => {
			const request = indexedDB.open(this.dbName, this.version);
			request.onupgradeneeded = (e) => {
				const db = e.target.result;
				db.createObjectStore(this.storeName, this.storeOptions);
			};
			request.onsuccess = (e) => { this.db = e.target.result; resolve(this.db); };
			request.onerror = (e) => reject(e.target.error);
		});
	}

	async getStore(mode) {
		const db = await this.initDB();
		return db.transaction(this.storeName, mode).objectStore(this.storeName);
	}

}

class LocalFilesStorage extends LocalStorage {
	constructor(dbName = "FileStorageDB", storeName = "files") {
		super(dbName, storeName, { keyPath: "id", autoIncrement: true });
		//2do: add test files
	}

	async uploadFile(file) {
		const store = await this.getStore("readwrite");
		return new Promise((resolve, reject) => {
			const req = store.add(file);
			req.onsuccess = (e) => resolve(e.target.result);
			req.onerror = (e) => reject(e.target.error);
		});
	}

	async deleteFile(id) {
		const store = await this.getStore("readwrite");
		return new Promise((resolve, reject) => {
			const req = store.delete(id);
			req.onsuccess = () => resolve(true);
			req.onerror = (e) => reject(e.target.error);
		});
	}

	async renameFile(id, newName) {
		const store = await this.getStore("readwrite");
		return new Promise((resolve, reject) => {
			const getReq = store.get(id);
			getReq.onsuccess = () => {
				const file = getReq.result;
				if (!file) {
					return resolve(false);
				}
				file.name = newName;
				const putReq = store.put(file);
				putReq.onsuccess = () => resolve(true);
			};
		});
	}

	async updateFileMetadata(id, metadata) {
		const store = await this.getStore("readwrite");
		return new Promise((resolve, reject) => {
			const getReq = store.get(id);
			getReq.onsuccess = () => {
				const file = getReq.result;
				if (!file) {
					return resolve(false);
				}
				file.metadata = Object.fromEntries(Object.entries(metadata).filter(([_, value]) => typeof value !== 'function')); // all except funcs - only for metadata.save shugar
				const putReq = store.put(file);
				putReq.onsuccess = () => resolve(true);
			};
		});
	}

	async loadFile(id) {
		const store = await this.getStore("readonly");
		return new Promise((resolve, reject) => {
			const req = store.get(id);
			req.onsuccess = () => resolve(req.result || null);
			req.onerror = (e) => reject(e.target.error);
		});
	}

	async getAllFilesList() {
		const store = await this.getStore("readonly");
		return new Promise((resolve, reject) => {
			const list = [];
			const req = store.openCursor();
			req.onsuccess = (e) => {
				const cursor = e.target.result;
				if (cursor) {
					list.push({
						id: cursor.value.id,
						name: cursor.value.name,
						metadata: cursor.value.metadata || {}
					});
					cursor.continue();
				} else { resolve(list); }
			};
			req.onerror = (e) => reject(e.target.error);
		});
	}

}

class LocalSettingsStorage extends LocalStorage {
	constructor(dbName = "SettingsStorageDB", storeName = "settings") {
		super(dbName, storeName);
	}
	async saveSettings(settings) {
		const store = await this.getStore("readwrite");
		return new Promise((resolve, reject) => {
			const req = store.put(settings, "global_config");
			req.onsuccess = () => resolve(true);
			req.onerror = (e) => reject(e.target.error);
		});
	}

	async loadSettings(defaultSettings) {
		const store = await this.getStore("readwrite");
		return new Promise((resolve, reject) => {
			const req = store.get("global_config");
			req.onsuccess = async () => {
				const config = req.result;
				if (config !== undefined) {
					resolve(config);
				} else {
					await this.saveSettings(defaultSettings);
					resolve(defaultSettings);
				}
			};
			req.onerror = (e) => reject(e.target.error);
		});
	}
}
