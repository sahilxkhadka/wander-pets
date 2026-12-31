const D=process.env.PLAYDIR;
export default ({n,sub,j})=>sub?(j.messages.length<3?[{think:'x y',ms:600},{tool:'Write',input:{file_path:D+'/src/helper.js',content:'// a\n// b\n\n// c\n// d\n// e\n'}}]:[{text:'Written.',ms:200}]):[
 [{think:'x y',ms:2500},{tool:'Bash',input:{command:`cat > src/viaBash.js <<'EOF'\nexport const a = 1;\nexport const b = 2;\n\nexport const c = 3;\nEOF`,description:'write'}}],
 [{think:'x y',ms:500},{tool:'Read',input:{file_path:D+'/src/cart.js'}}],
 [{think:'x y',ms:500},{tool:'Edit',input:{file_path:D+'/src/cart.js',old_string:'item.price, 0',new_string:'item.price * item.quantity, 0'}}],
 [{think:'x y',ms:500},{tool:'Agent',input:{description:'write a helper',prompt:'write it',subagent_type:'general-purpose',run_in_background:false}}],
 [{think:'x y',ms:500},{tool:'Bash',input:{command:`echo '// end' >> src/cart.js && git add -A && git -c user.name=a -c user.email=a@b commit -qm wip`,description:'append'}}],
 [{think:'x y z',ms:+(process.env.THINK||12000)},{text:'Done.',ms:300}],
][n]??[{text:'Hello.',ms:300}];
