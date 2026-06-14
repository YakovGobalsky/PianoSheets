class PopupWindow {
	constructor(overlayId) {
		this.overlay = document.getElementById(overlayId);

		this.overlay.querySelector('#close-btn').addEventListener('click', () => this.close());
		this.overlay.addEventListener('click', (e) => {
			if (e.target === this.overlay) {
				this.close();
			}
		});
	}

	open() {
		//console.log(`open`);
		this.overlay.style.display = 'flex';
	}

	close() {
		this.overlay.style.display = 'none';
	}
}
