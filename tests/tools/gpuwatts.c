// The power the graphics chip draws, in watts, over argv[1] seconds: what macOS's own counters say (IOReport's energy
// model, as powermetrics reads, but with no password), for the whole machine. heat.mjs builds and runs it:
//   cc gpuwatts.c -framework CoreFoundation -lIOReport
#include <CoreFoundation/CoreFoundation.h>
#include <stdio.h>
#include <stdlib.h>
#include <unistd.h>

typedef struct IOReportSubscription *Subscription;
extern CFMutableDictionaryRef IOReportCopyChannelsInGroup(CFStringRef group, CFStringRef subgroup, uint64_t, uint64_t, uint64_t);
extern Subscription IOReportCreateSubscription(void *, CFMutableDictionaryRef channels, CFMutableDictionaryRef *subscribed, uint64_t, CFTypeRef);
extern CFDictionaryRef IOReportCreateSamples(Subscription, CFMutableDictionaryRef channels, CFTypeRef);
extern CFDictionaryRef IOReportCreateSamplesDelta(CFDictionaryRef, CFDictionaryRef, CFTypeRef);
extern int64_t IOReportSimpleGetIntegerValue(CFDictionaryRef channel, int);
extern CFStringRef IOReportChannelGetChannelName(CFDictionaryRef channel);
extern CFStringRef IOReportChannelGetUnitLabel(CFDictionaryRef channel);

int main(int argc, char **argv) {
  double seconds = argc > 1 ? atof(argv[1]) : 1;
  CFMutableDictionaryRef all = IOReportCopyChannelsInGroup(CFSTR("Energy Model"), NULL, 0, 0, 0), channels = NULL;
  Subscription report = all ? IOReportCreateSubscription(NULL, all, &channels, 0, NULL) : NULL;
  if (!report) return 1;
  CFDictionaryRef before = IOReportCreateSamples(report, channels, NULL);
  usleep((useconds_t)(seconds * 1e6));
  CFDictionaryRef used = IOReportCreateSamplesDelta(before, IOReportCreateSamples(report, channels, NULL), NULL);
  CFArrayRef list = CFDictionaryGetValue(used, CFSTR("IOReportChannels"));
  for (CFIndex i = 0; i < CFArrayGetCount(list); i++) {
    CFDictionaryRef channel = CFArrayGetValueAtIndex(list, i);
    if (!CFEqual(IOReportChannelGetChannelName(channel), CFSTR("GPU Energy"))) continue;
    char unit[8] = "";
    CFStringGetCString(IOReportChannelGetUnitLabel(channel), unit, sizeof unit, kCFStringEncodingUTF8);
    double joules = IOReportSimpleGetIntegerValue(channel, 0) * (unit[0] == 'n' ? 1e-9 : unit[0] == 'u' ? 1e-6 : 1e-3);
    printf("%.3f\n", joules / seconds);
    return 0;
  }
  return 1;
}
