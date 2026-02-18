// YouTube MP3 Downloader - Frontend App

class YouTubeDownloader {
    constructor() {
        this.videos = [];
        this.init();
    }

    init() {
        // Elementos del DOM
        this.urlInput = document.getElementById('urlInput');
        this.getInfoBtn = document.getElementById('getInfoBtn');
        this.clearBtn = document.getElementById('clearBtn');
        this.downloadAllBtn = document.getElementById('downloadAllBtn');
        this.videosList = document.getElementById('videosList');
        this.downloadsList = document.getElementById('downloadsList');
        this.loadingOverlay = document.getElementById('loadingOverlay');
        this.statsSection = document.getElementById('statsSection');
        this.resultsSection = document.getElementById('resultsSection');
        this.downloadSection = document.getElementById('downloadSection');

        // Event listeners
        this.getInfoBtn.addEventListener('click', () => this.getVideosInfo());
        this.clearBtn.addEventListener('click', () => this.clearAll());
        this.downloadAllBtn.addEventListener('click', () => this.downloadAll());

        // Enter key en textarea
        this.urlInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey && e.key === 'Enter') {
                this.getVideosInfo();
            }
        });
    }

    showLoading(show = true) {
        this.loadingOverlay.style.display = show ? 'flex' : 'none';
    }

    clearAll() {
        this.urlInput.value = '';
        this.videos = [];
        this.videosList.innerHTML = '';
        this.downloadsList.innerHTML = '';
        this.statsSection.style.display = 'none';
        this.resultsSection.style.display = 'none';
        this.downloadSection.style.display = 'none';
    }

    parseUrls() {
        const text = this.urlInput.value.trim();
        if (!text) return [];

        // Expresión regular para detectar URLs de YouTube
        const youtubeRegex = /(https?:\/\/)?(www\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/g;
        
        const urls = [];
        const lines = text.split('\n');

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue;

            // Intentar extraer URL con regex
            const matches = trimmedLine.match(youtubeRegex);
            if (matches) {
                matches.forEach(match => {
                    // Asegurar que tenga https://
                    let url = match;
                    if (!url.startsWith('http')) {
                        url = 'https://' + url;
                    }
                    urls.push(url);
                });
            } else if (trimmedLine.includes('youtube.com') || trimmedLine.includes('youtu.be')) {
                // Si contiene youtube pero no matcheó el regex, intentar limpiar
                const cleaned = this.cleanYouTubeUrl(trimmedLine);
                if (cleaned) {
                    urls.push(cleaned);
                }
            }
        }

        return urls;
    }

    cleanYouTubeUrl(url) {
        // Remover espacios y caracteres extraños
        url = url.trim().replace(/\s+/g, '');
        
        // Asegurar que tenga el protocolo
        if (!url.startsWith('http')) {
            if (url.startsWith('www.')) {
                url = 'https://' + url;
            } else if (url.startsWith('youtube.com') || url.startsWith('youtu.be')) {
                url = 'https://' + url;
            }
        }

        // Validar que sea una URL válida de YouTube
        if (url.includes('youtube.com/watch?v=') || url.includes('youtu.be/') || url.includes('youtube.com/shorts/')) {
            return url;
        }

        return null;
    }

    async getVideosInfo() {
        const urls = this.parseUrls();

        if (urls.length === 0) {
            this.showMessage('❌ No se encontraron URLs válidas de YouTube. Asegúrate de pegar URLs completas.', 'error');
            return;
        }

        console.log('URLs detectadas:', urls); // Para debug

        this.showLoading(true);
        this.videos = [];

        for (let i = 0; i < urls.length; i++) {
            try {
                console.log(`Obteniendo info de: ${urls[i]}`);
                const info = await this.fetchVideoInfo(urls[i]);
                this.videos.push(info);
            } catch (error) {
                console.error('Error obteniendo info:', error);
                this.videos.push({
                    url: urls[i],
                    error: true,
                    errorMessage: 'No se pudo obtener información del video'
                });
            }
        }

        this.showLoading(false);
        
        if (this.videos.length === 0) {
            this.showMessage('❌ No se pudo obtener información de ningún video', 'error');
        } else {
            this.displayVideos();
            this.updateStats();
        }
    }

    async fetchVideoInfo(url) {
        const response = await fetch('/api/video-info', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ url })
        });

        if (!response.ok) {
            throw new Error('Error al obtener información');
        }

        return await response.json();
    }

    displayVideos() {
        this.videosList.innerHTML = '';
        
        if (this.videos.length === 0) {
            this.resultsSection.style.display = 'none';
            return;
        }

        this.resultsSection.style.display = 'block';

        this.videos.forEach((video, index) => {
            const card = this.createVideoCard(video, index);
            this.videosList.appendChild(card);
        });
    }

    createVideoCard(video, index) {
        const card = document.createElement('div');
        card.className = 'video-card';

        if (video.error) {
            card.innerHTML = `
                <div class="video-info">
                    <div class="video-title">❌ ${video.errorMessage}</div>
                    <div class="video-meta">
                        <span>URL: ${video.url}</span>
                    </div>
                </div>
            `;
            return card;
        }

        card.innerHTML = `
            <img src="${video.thumbnail}" alt="${video.title}" class="video-thumbnail">
            <div class="video-info">
                <div class="video-title">${video.title}</div>
                <div class="video-meta">
                    <span>⏱️ ${video.durationFormatted}</span>
                    <span>👤 ${video.uploader}</span>
                    ${video.viewCount ? `<span>👁️ ${this.formatViews(video.viewCount)}</span>` : ''}
                </div>
            </div>
            <div class="video-actions">
                <button class="btn btn-download" onclick="app.downloadVideo(${index})">
                    ⬇️ Descargar MP3
                </button>
            </div>
        `;

        return card;
    }

    updateStats() {
        const validVideos = this.videos.filter(v => !v.error);
        
        if (validVideos.length === 0) {
            this.statsSection.style.display = 'none';
            return;
        }

        this.statsSection.style.display = 'grid';

        // Total de videos
        document.getElementById('totalVideos').textContent = validVideos.length;

        // Duración total
        const totalSeconds = validVideos.reduce((sum, v) => sum + (v.duration || 0), 0);
        document.getElementById('totalDuration').textContent = this.formatDuration(totalSeconds);

        // Videos listos
        document.getElementById('readyCount').textContent = validVideos.length;
    }

    formatDuration(seconds) {
        if (!seconds) return '0:00';
        
        const hours = Math.floor(seconds / 3600);
        const minutes = Math.floor((seconds % 3600) / 60);
        const secs = seconds % 60;
        
        if (hours > 0) {
            return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
        }
        return `${minutes}:${secs.toString().padStart(2, '0')}`;
    }

    formatViews(views) {
        if (views >= 1000000) {
            return (views / 1000000).toFixed(1) + 'M';
        } else if (views >= 1000) {
            return (views / 1000).toFixed(1) + 'K';
        }
        return views.toString();
    }

    async downloadVideo(index) {
        const video = this.videos[index];
        
        if (video.error) {
            this.showMessage('No se puede descargar este video', 'error');
            return;
        }

        this.addDownloadItem(video, 'downloading');

        try {
            const response = await fetch('/api/download', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    url: video.url,
                    title: video.title
                })
            });

            if (!response.ok) {
                throw new Error('Error en la descarga');
            }

            const result = await response.json();
            this.updateDownloadItem(video.id, 'success');
            this.showMessage(`✅ "${video.title}" descargado exitosamente`, 'success');

        } catch (error) {
            console.error('Error en descarga:', error);
            this.updateDownloadItem(video.id, 'error');
            this.showMessage(`❌ Error al descargar "${video.title}"`, 'error');
        }
    }

    async downloadAll() {
        const validVideos = this.videos.filter(v => !v.error);
        
        if (validVideos.length === 0) {
            this.showMessage('No hay videos válidos para descargar', 'error');
            return;
        }

        const confirmed = confirm(`¿Descargar ${validVideos.length} video(s)?`);
        if (!confirmed) return;

        for (const video of validVideos) {
            await this.downloadVideo(this.videos.indexOf(video));
        }
    }

    addDownloadItem(video, status) {
        this.downloadSection.style.display = 'block';

        const existingItem = document.getElementById(`download-${video.id}`);
        if (existingItem) {
            return;
        }

        const item = document.createElement('div');
        item.className = 'download-item';
        item.id = `download-${video.id}`;

        let statusText = '⏳ Descargando...';
        let statusClass = '';

        if (status === 'success') {
            statusText = '✅ Completado';
            statusClass = 'success';
        } else if (status === 'error') {
            statusText = '❌ Error';
            statusClass = 'error';
        }

        item.innerHTML = `
            <div class="download-info">
                <div class="download-title">${video.title}</div>
                <div class="download-status ${statusClass}" data-id="${video.id}">
                    ${statusText}
                </div>
            </div>
        `;

        this.downloadsList.appendChild(item);
    }

    updateDownloadItem(videoId, status) {
        const statusElement = document.querySelector(`.download-status[data-id="${videoId}"]`);
        
        if (!statusElement) return;

        statusElement.classList.remove('success', 'error');

        if (status === 'success') {
            statusElement.textContent = '✅ Completado';
            statusElement.classList.add('success');
        } else if (status === 'error') {
            statusElement.textContent = '❌ Error';
            statusElement.classList.add('error');
        }
    }

    showMessage(message, type = 'info') {
        const messageDiv = document.createElement('div');
        messageDiv.className = type === 'error' ? 'error-message' : 'success-message';
        messageDiv.textContent = message;

        const main = document.querySelector('main');
        main.insertBefore(messageDiv, main.firstChild);

        setTimeout(() => {
            messageDiv.remove();
        }, 5000);
    }
}

// Inicializar la aplicación
const app = new YouTubeDownloader();

console.log('🎵 YouTube MP3 Downloader cargado');
console.log('Desarrollado con ❤️');