// Runs one solution on the test inputs. Started as a locked-down process: it may not read, write or start anything.
// Stays listening so the process is not gone before its answer is read. The parent ends it.
process.on('message', async ({ code, cases }) => {
  let results;
  try {
    const { solve } = await import(`data:text/javascript,${encodeURIComponent(code)}`);
    results = [];
    for (const args of cases) {
      // Copied at once, so work finishing later does not count. The arguments come back too, so a changed input is noticed.
      try { results.push({ value: structuredClone(await solve(...args)), args }); } catch { results.push({ threw: true, args }); }
    }
    process.send({ results });
  } catch (err) { process.send({ error: err.message }); }
});
