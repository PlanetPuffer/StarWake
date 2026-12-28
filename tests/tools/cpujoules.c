// What processes have cost the CPU so far, as the kernel counts it for each: `cpujoules <pid>...` prints a line for each, its
// nanojoules and its instructions in thousands. Unlike the time a process ran, what else the machine does hardly moves
// them. Read by heat.mjs, which builds it. macOS only.
#include <libproc.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/resource.h>

int main(int argc, char **argv) {
  for (int i = 1; i < argc; i++) {
    struct rusage_info_v6 info;
    if (proc_pid_rusage(atoi(argv[i]), RUSAGE_INFO_V6, (rusage_info_t *)&info)) return 1;
    printf("%llu %llu\n", info.ri_energy_nj, info.ri_instructions / 1000);
  }
  return 0;
}
