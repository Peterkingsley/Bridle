import { createContext, useContext, type ComponentProps } from 'react';
import type { ViewStyle } from 'react-native';
import { View } from 'react-native';
import { Label } from './ui/core';

// Measured from the Figma desktop export, Home 2:4 / content 16:110209.
export const homeDesign = { frameWidth:400, contentWidth:347, contentTop:61, gap:18 } as const;
export const HomeScale = createContext(1);
export const useHomeScale = () => useContext(HomeScale);
export function homeBox(scale:number,x:number,y:number,width?:number,height?:number):Pick<ViewStyle,'position'|'left'|'top'|'width'|'height'> {
  return {position:'absolute',left:x*scale,top:y*scale,
    ...(width===undefined?{}:{width:width*scale}),...(height===undefined?{}:{height:height*scale})};
}
export function HomeLabel({fontSize=13,lineHeight=fontSize*1.22,style,...props}:ComponentProps<typeof Label>&{
  fontSize?:number;lineHeight?:number;
}) {
  const scale=useHomeScale();
  return <Label numberOfLines={1} {...props} style={[{fontSize:fontSize*scale,lineHeight:lineHeight*scale,includeFontPadding:false},style]}/>;
}
// Figma's inside stroke does not inset its children. Keep the stroke in an overlay.
export function HomeStroke({radius,color}:{radius:number;color:string}) {
  const scale=useHomeScale();
  return <View pointerEvents="none" style={{position:'absolute',inset:0,borderWidth:scale,borderRadius:radius*scale,borderColor:color}}/>;
}
