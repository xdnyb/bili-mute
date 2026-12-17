// clang -framework AppKit -fobjc-arc tools/icons.m -o /tmp/bm-icons && /tmp/bm-icons
#import <AppKit/AppKit.h>
static void line(CGContextRef c, CGFloat x, CGFloat y, CGFloat a, CGFloat b, CGFloat w) {
    CGContextSetLineWidth(c,w);
    CGContextMoveToPoint(c,x,y);
    CGContextAddLineToPoint(c,a,b);
    CGContextStrokePath(c);
}

static void render(int n, BOOL toolbar, BOOL beta) {
    int width=n*4;
    CGColorSpaceRef rgb=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGContextRef c=CGBitmapContextCreate(NULL,width,width,8,0,rgb,kCGImageAlphaPremultipliedLast);
    CGColorSpaceRelease(rgb);
    CGContextTranslateCTM(c,0,width);
    CGContextScaleCTM(c,width/36.,-width/36.);
    CGContextSetLineCap(c,kCGLineCapRound);
    CGContextSetRGBStrokeColor(c,0,toolbar?0:161./255,toolbar?0:214./255,1);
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
    CGImageRef src=CGBitmapContextCreateImage(c);
    NSBitmapImageRep *rep=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:n pixelsHigh:n
        bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace
        bytesPerRow:0 bitsPerPixel:0];
    CGContextRef dst=[NSGraphicsContext graphicsContextWithBitmapImageRep:rep].CGContext;
    CGContextSetInterpolationQuality(dst,kCGInterpolationHigh);
    CGContextDrawImage(dst,CGRectMake(0,0,n,n),src);
    NSString *path=[NSString stringWithFormat:@"extension/%@%d.png",toolbar?@"mute":@"icon",n];
    if (![[rep representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path atomically:YES]) exit(1);
    CGImageRelease(src);
    CGContextRelease(c);
}
int main(int argc,char **argv) {
    @autoreleasepool {
        BOOL beta=argc>1 && strcmp(argv[1],"--beta")==0;
        for (NSNumber *n in @[@16,@19,@24,@32,@38,@48,@64]) render(n.intValue,YES,beta);
        for (NSNumber *n in @[@16,@32,@48,@64,@96,@128,@256,@512]) render(n.intValue,NO,beta);
    }
}
