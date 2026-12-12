// Where data lives on disk. Everything stays inside server/.
const path = require('path');

const SERVER_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(SERVER_DIR, 'data');

module.exports = {
  SERVER_DIR,
  DATA_DIR,
  AUDIO_DIR: path.join(DATA_DIR, 'audio'), // audio/<meeting_id>/mic.webm and tab.webm
  UPLOAD_DIR: path.join(DATA_DIR, 'uploads'), // multer's temporary landing spot
  WORK_DIR: path.join(DATA_DIR, 'work'), // decoded PCM while a meeting is processed
  audioPath: (meetingId, track) => path.join(DATA_DIR, 'audio', meetingId, `${track}.webm`),
};
