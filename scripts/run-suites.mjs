export async function runSuites(suites, report = console) {
  const failures = [];
  for (const suite of suites) {
    report.log(`\n--- ${suite.name} ---`);
    try {
      const status = await suite.run();
      if (status !== 0) {
        failures.push(suite.name);
        report.error(`${suite.name} failed with exit code ${status}.`);
      }
    } catch (error) {
      failures.push(suite.name);
      report.error(`${suite.name} failed:`, error);
    }
  }
  return failures;
}
