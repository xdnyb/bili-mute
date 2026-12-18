// clang -framework AppKit -fobjc-arc tools/icons.m -o /tmp/bm-icons && /tmp/bm-icons
#import <AppKit/AppKit.h>
static void line(CGContextRef c, CGFloat x, CGFloat y, CGFloat a, CGFloat b, CGFloat w) {
    CGContextSetLineWidth(c,w);
    CGContextMoveToPoint(c,x,y);
    CGContextAddLineToPoint(c,a,b);
    CGContextStrokePath(c);
}

static void render(int n, BOOL toolbar, BOOL beta, BOOL chrome) {
    int width=n*4;
    CGColorSpaceRef rgb=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGContextRef c=CGBitmapContextCreate(NULL,width,width,8,0,rgb,kCGImageAlphaPremultipliedLast);
    CGColorSpaceRelease(rgb);
    CGContextTranslateCTM(c,0,width);
    CGContextScaleCTM(c,width/36.,-width/36.);
    CGContextSetLineCap(c,kCGLineCapRound);
    CGContextSetRGBStrokeColor(c,0,toolbar?0:161./255,toolbar?0:214./255,1);
    if (chrome) {
        line(c,11,3.5,15.8,9.8,3.4);
        line(c,25,3.5,20.2,9.8,3.4);
        CGPathRef frame=CGPathCreateWithRoundedRect(CGRectMake(3.5,9.8,29,21.8),6,6,NULL);
        CGContextSetLineWidth(c,3.4);
        CGContextAddPath(c,frame);
        CGContextStrokePath(c);
        CGPathRelease(frame);
        // Slightly deepen and thicken the eyelids at toolbar scale.
        CGContextSetLineWidth(c,n<=16?2.5:2);
        for (int x=12; x<=24; x+=12) {
            CGContextMoveToPoint(c,x-3.2,20);
            CGContextAddQuadCurveToPoint(c,x,n<=16?25:24,x+3.2,20);
            CGContextStrokePath(c);
        }
    } else {
        line(c,9,4,14,9,3.6);
        line(c,27,4,22,9,3.6);
        CGPathRef frame=CGPathCreateWithRoundedRect(CGRectMake(4,9,28,20),4,4,NULL);
        CGContextSetLineWidth(c,4);
        CGContextAddPath(c,frame);
        CGContextStrokePath(c);
        CGPathRelease(frame);
        line(c,12,17,12,19.5,3.6);
        line(c,24,17,24,19.5,3.6);
        CGContextSetBlendMode(c,kCGBlendModeClear);
        line(c,3,3,33,33,n<=24?7.6:6.6);
        CGContextSetBlendMode(c,kCGBlendModeNormal);
        if (beta && !toolbar) CGContextSetRGBStrokeColor(c,1,.56,0,1);
        line(c,3,3,33,33,3.8);
    }
    CGImageRef src=CGBitmapContextCreateImage(c);
    NSBitmapImageRep *rep=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:n pixelsHigh:n
        bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace
        bytesPerRow:0 bitsPerPixel:0];
    CGContextRef dst=[NSGraphicsContext graphicsContextWithBitmapImageRep:rep].CGContext;
    CGContextSetInterpolationQuality(dst,kCGInterpolationHigh);
    CGContextDrawImage(dst,CGRectMake(0,0,n,n),src);
    NSString *path=[NSString stringWithFormat:@"%@/%@%d.png",chrome?@"chrome/icons":@"extension",toolbar?@"mute":@"icon",n];
    if (![[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path atomically:YES]) exit(1);
    CGImageRelease(src);
    CGContextRelease(c);
}
int main(int argc,char **argv) {
    @autoreleasepool {
        if (argc>1 && strcmp(argv[1],"--chrome")==0) {
            for (NSNumber *n in @[@16,@32,@48,@128]) render(n.intValue,NO,NO,YES);
            return 0;
        }
        BOOL beta=argc>1 && strcmp(argv[1],"--beta")==0;
        for (NSNumber *n in @[@16,@19,@24,@32,@38,@48,@64]) render(n.intValue,YES,beta,NO);
        for (NSNumber *n in @[@16,@32,@48,@64,@96,@128,@256,@512]) render(n.intValue,NO,beta,NO);
    }
}
