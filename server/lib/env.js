// Loads the optional server/.env file. Nothing in it is required.
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
