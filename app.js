import mysql from "mysql2/promise";
import { v4 as uuidv4, v7 as uuidv7 } from "uuid";

const connection = await mysql.createConnection({
  host: "localhost",
  user: "root",
  password: "123456q@3",
  database: "uuid_benchmark",
  multipleStatements: true,
});

async function setupTables() {
  console.log("Dropping & creating tables...");
  await connection.query(`
    DROP TABLE IF EXISTS t_auto;
    CREATE TABLE t_auto (
      id BIGINT UNSIGNED PRIMARY KEY AUTO_INCREMENT,
      data CHAR(50) DEFAULT 'sample'
    );

    DROP TABLE IF EXISTS t_uuidv4;
    CREATE TABLE t_uuidv4 (
      id BINARY(16) PRIMARY KEY,
      data CHAR(50) DEFAULT 'sample'
    );

    DROP TABLE IF EXISTS t_uuidv7;
    CREATE TABLE t_uuidv7 (
      id BINARY(16) PRIMARY KEY,
      data CHAR(50) DEFAULT 'sample'
    );
  `);
}

async function insertData(table, generator, count = 1000000) {
  console.log(`\nInserting ${count.toLocaleString()} rows into ${table} ...`);
  console.time(`Insert ${table}`);

  const batchSize = 1000;
  const values = [];
  for (let i = 0; i < count; i++) {
    const uuid = generator(); // plain text UUID (e.g., '550e8400-e29b-41d4-a716-446655440000')
    values.push([uuid, "sample"]);

    if (values.length >= batchSize) {
      if (table === "t_auto") {
        await connection.query(
          `INSERT INTO ${table} (data) VALUES ?`,
          [values.map(v => [v[1]])]
        );
      } else if (table === "t_uuidv4") {
        // MySQL converts UUID → BIN
        await connection.query(
          `INSERT INTO ${table} (id, data)
           VALUES ${values.map(() => "(UUID_TO_BIN(?), ?)").join(",")}`,
          values.flat()
        );
      } else if (table === "t_uuidv7") {
        // Use UUID_TO_BIN(uuid, 1) for time-order optimization
        await connection.query(
          `INSERT INTO ${table} (id, data)
           VALUES ${values.map(() => "(UUID_TO_BIN(?, 1), ?)").join(",")}`,
          values.flat()
        );
      }
      values.length = 0;
    }
  }

  console.timeEnd(`Insert ${table}`);
}

async function testLookup(table) {
  console.log(`\nTesting SELECT speed for ${table} ...`);

  const [rows] = await connection.query(`SELECT id FROM ${table} ORDER BY RAND() LIMIT 1`);
  const id = rows[0]?.id;
  if (!id) return console.log(`No data in ${table}`);

  console.time(`Select ${table}`);
  await connection.query(`SELECT * FROM ${table} WHERE id = ?`, [id]);
  console.timeEnd(`Select ${table}`);
}

async function main() {
  // await setupTables();

  // await insertData("t_auto", () => null);
  // await insertData("t_uuidv4", uuidv4);
  // await insertData("t_uuidv7", uuidv7);

  await testLookup("t_auto");
  await testLookup("t_uuidv4");
  await testLookup("t_uuidv7");

  await connection.end();
  console.log("\n✅ Benchmark completed.");
}

main().catch(err => {
  console.error("❌ Error:", err);
  process.exit(1);
});
