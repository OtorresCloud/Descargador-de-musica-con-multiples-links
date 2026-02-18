// Servidor Node.js para YouTube MP3 Downloader
const express = require('express');
const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static('public'));

// Crear carpeta de descargas si no existe
const DOWNLOAD_DIR = path.join(__dirname, 'downloads');
if (!fs.existsSync(DOWNLOAD_DIR)) {
    fs.mkdirSync(DOWNLOAD_DIR);
}

// Endpoint para obtener información del video
app.post('/api/video-info', (req, res) => {
    const { url } = req.body;
    
    if (!url) {
        return res.status(400).json({ error: 'URL es requerida' });
    }

    console.log(`[INFO] Obteniendo información de: ${url}`);

    const command = `yt-dlp --dump-json "${url}"`;
    
    exec(command, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
        if (error) {
            console.error('[ERROR] Error al ejecutar yt-dlp:', error.message);
            console.error('[ERROR] stderr:', stderr);
            return res.status(500).json({ 
                error: 'No se pudo obtener información del video',
                details: stderr,
                message: 'Verifica que la URL sea válida y que yt-dlp esté instalado correctamente'
            });
        }

        try {
            const info = JSON.parse(stdout);
            
            // Extraer información relevante
            const videoInfo = {
                id: info.id,
                title: info.title,
                duration: info.duration, // en segundos
                durationFormatted: formatDuration(info.duration),
                thumbnail: info.thumbnail,
                uploader: info.uploader,
                viewCount: info.view_count,
                url: url
            };
            
            console.log(`[SUCCESS] Información obtenida: ${videoInfo.title}`);
            res.json(videoInfo);
        } catch (parseError) {
            console.error('[ERROR] Error al parsear JSON:', parseError);
            res.status(500).json({ 
                error: 'Error al procesar información del video',
                message: 'La respuesta de yt-dlp no es válida'
            });
        }
    });
});

// Endpoint para descargar MP3
app.post('/api/download', (req, res) => {
    const { url, title } = req.body;
    
    if (!url) {
        return res.status(400).json({ error: 'URL es requerida' });
    }

    const outputTemplate = path.join(DOWNLOAD_DIR, '%(title)s.%(ext)s');
    const command = `yt-dlp -x --audio-format mp3 --audio-quality 192 -o "${outputTemplate}" "${url}"`;
    
    console.log(`Descargando: ${title || url}`);
    
    exec(command, (error, stdout, stderr) => {
        if (error) {
            console.error('Error en descarga:', error);
            return res.status(500).json({ 
                error: 'Error al descargar el video',
                details: stderr 
            });
        }

        res.json({ 
            success: true, 
            message: 'Descarga completada',
            title: title 
        });
    });
});

// Endpoint para obtener información de múltiples videos
app.post('/api/batch-info', async (req, res) => {
    const { urls } = req.body;
    
    if (!urls || !Array.isArray(urls)) {
        return res.status(400).json({ error: 'URLs debe ser un array' });
    }

    const results = [];
    
    for (const url of urls) {
        try {
            const info = await getVideoInfo(url);
            results.push({ success: true, data: info });
        } catch (error) {
            results.push({ success: false, url, error: error.message });
        }
    }
    
    res.json(results);
});

// Función auxiliar para obtener info de un video
function getVideoInfo(url) {
    return new Promise((resolve, reject) => {
        const command = `yt-dlp --dump-json "${url}"`;
        
        exec(command, { maxBuffer: 1024 * 1024 * 10 }, (error, stdout, stderr) => {
            if (error) {
                reject(new Error('No se pudo obtener información del video'));
                return;
            }

            try {
                const info = JSON.parse(stdout);
                resolve({
                    id: info.id,
                    title: info.title,
                    duration: info.duration,
                    durationFormatted: formatDuration(info.duration),
                    thumbnail: info.thumbnail,
                    uploader: info.uploader,
                    viewCount: info.view_count,
                    url: url
                });
            } catch (parseError) {
                reject(new Error('Error al procesar información'));
            }
        });
    });
}

// Función para formatear duración
function formatDuration(seconds) {
    if (!seconds) return '0:00';
    
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
        return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
}

// Verificar dependencias al iniciar
function checkDependencies() {
    return new Promise((resolve) => {
        exec('yt-dlp --version', (error) => {
            if (error) {
                console.error('❌ yt-dlp no está instalado');
                console.log('Instala con: winget install yt-dlp');
                resolve(false);
            } else {
                console.log('✅ yt-dlp está instalado');
                resolve(true);
            }
        });
    });
}

// Iniciar servidor
async function startServer() {
    const hasYtDlp = await checkDependencies();
    
    if (!hasYtDlp) {
        console.log('\n⚠️  Por favor instala yt-dlp antes de continuar');
        process.exit(1);
    }
    
    app.listen(PORT, () => {
        console.log('\n' + '='.repeat(50));
        console.log('🎵 YouTube MP3 Downloader Server');
        console.log('='.repeat(50));
        console.log(`\n✅ Servidor corriendo en: http://localhost:${PORT}`);
        console.log(`📁 Descargas se guardan en: ${DOWNLOAD_DIR}`);
        console.log('\n💡 Abre tu navegador en: http://localhost:3000\n');
    });
}

startServer();