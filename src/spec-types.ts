export interface SpecField {name:string;key:string;control:string;required:string;rule:string}
export interface SpecCase {id:string;title:string;given:string;steps:string[];expected:string[]}
export interface SpecSection {id:string;title:string;summary:string;entry:string;requirements:string[];fields:SpecField[];rules:string[];flows:string[];cases:SpecCase[];limits:string[]}
export interface Requirement {id:string;group:string;title:string;acceptance:string;section:string}
export interface Contract {name:string;method:string;path:string;input:string;output:string;rules:string}
export interface SpecAppendix {title:string;paragraphs:string[];table?:{headers:string[];rows:string[][]};code?:string}
