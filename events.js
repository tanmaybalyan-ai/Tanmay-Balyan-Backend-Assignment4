const EventEmitter = require("events");

// Node's built-in EventEmitter is used for simple application-level events.
const eventBus = new EventEmitter();
eventBus.setMaxListeners(20);

module.exports = { eventBus };
