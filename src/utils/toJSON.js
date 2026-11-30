export const toJSONOptions = {
  transform: (doc, ret) => {
    delete ret._id;
    delete ret.__v;

    return ret;
  },
};


export const alertToJSONOptions = {
  transform: (doc, ret) => {
    ret.id = ret._id.toString();

    delete ret._id;
    delete ret.__v;

    return ret;
  }
}
