// Linking numbers: several shapes share one number, colour and note (G), and are separated again (Shift+G).
'use strict';

// G: the selected shapes' numbers become one – the smallest number wins with its colour;
// the notes are joined in number order, a blank line between them.
function linkSelected(){
  const selectedGroups = new Set(selectedShapes().filter(isNumbered).map(groupOf));
  const firsts = numberedShapes().filter(shape => selectedGroups.has(groupOf(shape)));
  if (firsts.length < 2){
    toast(MSG_LINK_NEEDS_TWO);
    return;
  }
  const [target, ...others] = firsts;
  const label = `${others.map(shortNameOf).join(', ')} linked to ${shortNameOf(target)}`;
  const group = groupOf(target);
  const note = firsts.map(shape => shape.note.trim()).filter(Boolean).join(NOTE_BLOCK_SEPARATOR);
  const members = firsts.flatMap(groupMembers);
  members.forEach(shape => {
    shape.group = group;
    shape.color = target.color;
    shape.note = note;
  });
  keepGroupsTogether();
  commit(label);
  renderNotes();
  setSelection(members.map(shape => shape.id));
}

// Shift+G: each selected shape gets a number of its own again (the last one) and an empty note.
// When a whole group is selected, its first shape keeps the number.
function unlinkSelected(){
  const leaving = selectedShapes().filter(isNumbered).filter(shape => {
    const members = groupMembers(shape);
    const wholeGroupSelected = members.every(member => selection.has(member.id));
    return members.length > 1 && !(wholeGroupSelected && members[0] === shape);
  });
  if (!leaving.length){
    toast(MSG_NOTHING_TO_UNLINK);
    return;
  }
  const label = `${shapesLabel(leaving)} unlinked`;
  // the remaining members of every group keep their place, so their numbers do not change
  const staying = numberedShapes().flatMap(shape => groupMembers(shape).filter(member => !leaving.includes(member)));
  leaving.forEach(shape => {
    shape.group = nextShapeId++;
    shape.note = '';
  });
  setNumberedOrder([...staying, ...leaving]);
  commit(label);
  renderNotes();
  setSelection(leaving.map(shape => shape.id));
}

// Alt while starting a new shape: it joins the number of the selected shape.
const linkSourceFor = event => event.altKey ? selectedShapes().find(isNumbered) || null : null;
const linkedProperties = source => source ? {group:groupOf(source), color:source.color, note:source.note} : {};
