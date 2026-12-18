#import <Foundation/Foundation.h>
@interface BiliMuteHandler : NSObject <NSExtensionRequestHandling>
@end
@implementation BiliMuteHandler
- (void)beginRequestWithExtensionContext:(NSExtensionContext *)context {
    [context completeRequestReturningItems:@[] completionHandler:nil];
}
@end
