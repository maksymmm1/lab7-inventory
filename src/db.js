const pgp = require("pg-promise")();

const connectionString =
  process.env.DATABASE_URL ||
  "postgres://inventory:secretpassword@localhost:5432/inventory";

const db = pgp(connectionString);

module.exports = { db, pgp };