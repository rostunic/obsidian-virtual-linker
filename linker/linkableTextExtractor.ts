type OffsetInfo = {
    sourcePosition: number;
    linkRange: LinkRange | null;
    character: string;
}
type LinkRange = {
    start: number;
    end: number;
    globalStart: number;
    globalEnd: number;
}

export function linkableTextExtractor(text: string): TransformedText {
    const sourceOffsets: OffsetInfo[] = [];
    const linkRanges: LinkRange[] = [];
    let output = "";

    let sourcePosition = 0;

    const linkRegex = /\[([^\]]+)\]\(([^)]+)\)/g;

    for (const match of text.matchAll(linkRegex)) {
        const index = match.index;

        // Copy text before the match
        while (sourcePosition < index) {
            const character = text[sourcePosition];
            output += character;
            sourceOffsets.push({ sourcePosition, linkRange: null, character });
            sourcePosition++;
        }
        
        const visualStartIndexOfLink = sourceOffsets.length;
        const visualEndIndexOfLink = visualStartIndexOfLink + match[1].length - 1;
        const globalStart = index;
        const globalEnd = index + match[0].length - 1;
        const linkRange = { start: visualStartIndexOfLink, end: visualEndIndexOfLink, globalStart, globalEnd };
        linkRanges.push(linkRange);

        const display = match[1];

        // Copy the display text and map it to the source offsets
        const displaySourceStart = index + 1;

        for (let i = 0; i < display.length; i++) {
            const displayItem = display[i];
            output += displayItem;
            sourceOffsets.push({ sourcePosition: displaySourceStart + i, linkRange: linkRange, character: displayItem });
        }
        // Skip the link part in the source text
        sourcePosition = index + match[0].length;
    }

    // Copy any remaining text after the last match
    while (sourcePosition < text.length) {
        const character = text[sourcePosition];
        output += character;
        sourceOffsets.push({ sourcePosition, linkRange: null, character });
        sourcePosition++;
    }

    return {
        text: output,

        toSourceOffset(visibleOffset: number, isStart: boolean): number {
            if (visibleOffset <= 0) return 0;
            if (visibleOffset >= sourceOffsets.length) return text.length;
            
            const sourceOffset = sourceOffsets[visibleOffset];
            const linkRange = sourceOffset.linkRange;
            if(linkRange && isStart) {
                return linkRange.globalStart; // Return the position of the opening bracket '['
            }
            // if(linkRange && !isStart) {
            //     return linkRange.globalEnd; // Return the position of the closing parenthesis ')'
            // }
            return sourceOffset.sourcePosition;
        },
        isLinkOverlapForbidden(start: number, end: number): boolean {
            const info1 = sourceOffsets[start];
            const info2 = sourceOffsets[end - 1];
            if (!info1 || !info2) return false;
            if (info1.linkRange && start !== info1.linkRange.start) return true;
            if (info2.linkRange && end - 1 !== info2.linkRange.end) return true;
            if (!info1.linkRange || !info2.linkRange) return false;
            return info1.linkRange === info2.linkRange;
        },
        overlapsWithLink(start: number, end: number): boolean {
            const info1 = sourceOffsets[start];
            const info2 = sourceOffsets[end - 1];
            if (!info1 || !info2) return false;
            return info1.linkRange != null || info2.linkRange != null;
        }
    };
}

interface TransformedText {
    text: string;
    toSourceOffset(offset: number, isStart: boolean): number;
    isLinkOverlapForbidden(start: number, end: number): boolean;
    overlapsWithLink(start: number, end: number): boolean;
}