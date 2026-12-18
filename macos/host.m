#import <AppKit/AppKit.h>
#import <SafariServices/SafariServices.h>

int main(void) {
    @autoreleasepool {
        NSApplication *app = [NSApplication sharedApplication];
        [app setActivationPolicy:NSApplicationActivationPolicyRegular];
        [app activateIgnoringOtherApps:YES];
        NSAlert *info = [NSAlert new];
        info.messageText = @"BiliMute · 本机测试版";
        info.informativeText = @"在 Safari 设置的「开发者」中允许未签名的扩展，然后在「扩展」中启用 BiliMute。退出 Safari 后可能需要重新允许。请保留这个应用，并停用其他版本。";
        [info addButtonWithTitle:@"打开 Safari 扩展设置"];
        [info addButtonWithTitle:@"关闭"];
        if ([info runModal] == NSAlertFirstButtonReturn) {
            [SFSafariApplication showPreferencesForExtensionWithIdentifier:@"io.github.xdnyb.BiliMuteDev.Extension"
                completionHandler:^(NSError *error) {
                    dispatch_async(dispatch_get_main_queue(), ^{
                        if (error) {
                            NSAlert *alert = [NSAlert new];
                            alert.messageText = @"请手动打开 Safari 设置";
                            alert.informativeText = error.localizedDescription;
                            [alert runModal];
                        }
                        [app terminate:nil];
                    });
                }];
            [app run];
        }
    }
    return 0;
}
