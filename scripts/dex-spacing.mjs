export function formatDexSpacing(body){
 return body.replace(/^(\*\*(?:Choose a generation|Device controls|Controls|How to use this view|Text navigation controls):\*\*) (\S.*)$/gm,'$1  \n$2')
 .replace(/^(\*\*Device movement:\*\* .+?) (\*\*Power:\*\* .+?) (\*\*Reset:\*\* .+)$/gm,'$1\n\n$2\n\n$3')
 .replace(/^(Selected \d+ of \d+\.) (Previous \/ Next .+)$/gm,'$1  \n$2');
}
