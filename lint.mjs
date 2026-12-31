// Targeted lint rules for Atlas, in addition to the strict compiler check.
import fs from "node:fs";
import ts from "typescript";
import assert from "node:assert/strict";
for(const dir of ["app","worker","lib","public"]){
  for(const file of fs.readdirSync(dir).filter(f=>/\.(tsx?|js)$/.test(f))){
    const path=dir+"/"+file, src=fs.readFileSync(path,"utf8");
    const tree=ts.createSourceFile(path,src,ts.ScriptTarget.Latest,true);
    assert.equal(tree.parseDiagnostics.length,0,path);
    assert.doesNotMatch(src,/sb_secret_|service_role|dangerouslySetInnerHTML|\.innerHTML\s*=|x-atlas-member|cf-access-jwt/i,path);
    function visit(node){
      assert.ok(!ts.isDebuggerStatement(node),path);
      if(ts.isCallExpression(node))assert.notEqual(node.expression.getText(tree),"eval",path);
      ts.forEachChild(node,visit);
    }
    visit(tree);
  }
}
console.log("Atlas syntax, unsafe sinks and legacy identity lint passed");
