// Replaces schema.js of pelias/schema: the same index plus the fields from sound.js
const config = require('pelias-config').generate();
const configureFields = require('./mappings/configureFields');
const sound = require('./sound');

module.exports = {
  settings: sound.addAnalysis(require('./settings')()),
  mappings: sound.addFields(configureFields(require('./mappings/document'), config.schema))
};
