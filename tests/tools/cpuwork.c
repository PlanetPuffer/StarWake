// The processor instructions process argv[1] has run so far and the nanoseconds it has been on a core, all its threads
// together: what macOS counts for the user's own processes. drawcost.mjs builds and runs it:
//   cc cpuwork.c -o cpuwork
#include <libproc.h>
#include <mach/mach_time.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/resource.h>

int main(int argc, char **argv) {
  struct rusage_info_v4 used;
  mach_timebase_info_data_t base;
  if (argc < 2 || proc_pid_rusage(atoi(argv[1]), RUSAGE_INFO_V4, (rusage_info_t *)&used) != 0) return 1;
  mach_timebase_info(&base);
  printf("%llu %llu\n", used.ri_instructions, (used.ri_user_time + used.ri_system_time) * base.numer / base.denom);
  return 0;
}
